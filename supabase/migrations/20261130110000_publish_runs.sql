-- Publishing (docs/backend.md "Publishing"): per-target completion of a run, and the two state changes the `publish`
-- Edge Function needs to make atomically. Both functions are service role only.

alter table public.publish_runs add column completed text[] not null default '{}'
  check (completed <@ array['website', 'links']);

-- Starts a run, unless a run containing any requested target is still building and younger than 15 minutes (the same
-- window publish_status() uses before it calls a build failed). Returns the new run id, or null when one is in progress.
create function public.publish_start(p_targets text[], p_actor uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('publish_runs'));
  if exists (
    select 1 from public.publish_runs r
    where r.state = 'building' and r.started_at > now() - interval '15 minutes' and r.targets && p_targets
  ) then
    return null;
  end if;
  insert into public.publish_runs (targets, started_by) values (p_targets, p_actor) returning id into v_id;
  return v_id;
end $$;

-- Called when a build of one target finishes. Applies to the latest 'building' run (younger than 15 minutes) that
-- contains the target; builds do not know the run id. Returns that run's new state ('building' while other targets are
-- still running, 'live', 'failed'), or null when no such run exists (a build nobody asked the CMS for: ignored).
create function public.publish_complete(p_target text, p_ok boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare
  r public.publish_runs;
begin
  perform pg_advisory_xact_lock(hashtext('publish_runs'));
  select * into r from public.publish_runs
    where state = 'building' and started_at > now() - interval '15 minutes' and p_target = any (targets)
    order by started_at desc limit 1;
  if r.id is null then return null; end if;

  if not p_ok then
    update public.publish_runs set state = 'failed', finished_at = now() where id = r.id;
    return 'failed';
  end if;

  r.completed := (select coalesce(array_agg(distinct x), '{}') from unnest(r.completed || p_target) x);
  if r.targets <@ r.completed then
    update public.publish_runs set completed = r.completed, state = 'live', finished_at = now(),
      duration_sec = greatest(0, extract(epoch from now() - r.started_at)::int) where id = r.id;
    return 'live';
  end if;
  update public.publish_runs set completed = r.completed where id = r.id;
  return 'building';
end $$;

revoke all on function public.publish_start(text[], uuid), public.publish_complete(text, boolean) from public, anon, authenticated;
grant execute on function public.publish_start(text[], uuid), public.publish_complete(text, boolean) to service_role;
