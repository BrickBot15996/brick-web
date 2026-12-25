-- AI assistants (docs/backend.md "AI assistants"). A member connects one through Supabase Auth's OAuth server, so it acts as
-- that member: same email, same permissions. Its access token carries a signed `client_id` claim that a browser session never
-- has, so the database itself knows which changes an assistant made. Nothing the assistant sends can change that.

create function public.is_ai() returns boolean
language sql stable set search_path = '' as $$ select auth.jwt() ->> 'client_id' is not null $$;

-- ───────────────────────── marking ─────────────────────────
-- Rows from before this migration read false: nothing could connect as an assistant then.

alter table public.audit_log add column via_ai boolean not null default false;
alter table public.activity add column via_ai boolean not null default false;
alter table public.stock_events add column via_ai boolean not null default false;

-- One trigger for the three histories, so whatever a client sends in via_ai is overwritten.
create function public.mark_via_ai() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.via_ai := public.is_ai();
  return new;
end $$;
create trigger trg_via_ai before insert on public.audit_log for each row execute function public.mark_via_ai();
create trigger trg_via_ai before insert on public.activity for each row execute function public.mark_via_ai();
create trigger trg_via_ai before insert on public.stock_events for each row execute function public.mark_via_ai();

-- ───────────────────────── access ─────────────────────────

-- An assistant never holds `admin`: accounts, permissions and the audit log stay with people.
create or replace function public.has_permission(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_member() and not (p = 'admin' and public.is_ai()) and exists (
    select 1 from public.user_permissions up where up.user_id = auth.uid() and up.permission = p
  );
$$;

-- An assistant's session has no emailed code of its own. It counts as verified only when the member approved it from a
-- verified browser session moments before; a stolen password alone can start an OAuth session but never this.
alter table public.verified_sessions drop constraint verified_sessions_method_check;
alter table public.verified_sessions add constraint verified_sessions_method_check
  check (method in ('code', 'trusted-device', 'link', 'ai'));

create table public.ai_approvals (
  user_id uuid primary key references public.members (user_id) on delete cascade,
  approved_at timestamptz not null default now()
);
alter table public.ai_approvals enable row level security;   -- no policies: only the two functions below
revoke all on public.ai_approvals from anon, authenticated;

-- The auth app calls this when the member clicks Allow.
create function public.approve_ai() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.is_ai() or not public.is_member() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.ai_approvals (user_id) values (auth.uid())
  on conflict (user_id) do update set approved_at = now();
end $$;

-- The MCP servers call this first on every request. Spends the pending approval on a new session (once), then answers
-- like my_session(). A browser session is refused, so changes made through MCP are always marked.
create function public.ai_session() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_session uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if not public.is_ai() then
    raise exception 'not an AI connection' using errcode = '42501';
  end if;
  if not public.is_member() then
    delete from public.ai_approvals a using auth.sessions s
    where a.user_id = auth.uid() and a.approved_at > now() - interval '10 minutes'
      -- The session must be newer than the approval; the minute covers Auth's clock differing from the database's.
      and s.id = v_session and s.user_id = a.user_id and s.created_at > a.approved_at - interval '1 minute';
    if found then
      insert into public.verified_sessions (session_id, user_id, method) values (v_session, auth.uid(), 'ai')
      on conflict do nothing;
    end if;
  end if;
  return public.my_session();
end $$;

revoke execute on function public.is_ai(), public.mark_via_ai(), public.approve_ai(), public.ai_session()
  from public, anon, authenticated;
grant execute on function public.approve_ai(), public.ai_session() to authenticated;
