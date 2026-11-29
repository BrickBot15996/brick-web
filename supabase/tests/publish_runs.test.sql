-- publish_start / publish_complete: conflicts, per-target completion, failure, builds nobody asked for.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

-- isolate from runs already in the local database
update public.publish_runs set state = 'failed', finished_at = now() where state = 'building';

create temp table ids (name text primary key, id uuid);
grant all on ids to public;

-- a run for both targets
insert into ids select 'both', public.publish_start('{website,links}', null);
select isnt((select id from ids where name = 'both'), null, 'start: returns a run id');
select is(public.publish_start('{website}', null), null, 'start: refused while a run with that target is building');
select is(public.publish_start('{links}', null), null, 'start: refused for the other target too');

select is(public.publish_complete('website', true), 'building', 'complete: one of two targets leaves the run building');
select is((select completed from public.publish_runs where id = (select id from ids where name = 'both')), '{website}'::text[], 'complete: records the target');
select is(public.publish_complete('website', true), 'building', 'complete: the same target twice changes nothing');
select is(public.publish_complete('links', true), 'live', 'complete: the last target makes the run live');
select ok((select finished_at is not null and duration_sec is not null from public.publish_runs where id = (select id from ids where name = 'both')), 'complete: finished_at and duration_sec set');
select is(public.publish_complete('links', true), null, 'complete: no building run is ignored');

-- a failed build
insert into ids select 'site', public.publish_start('{website}', null);
select is(public.publish_complete('website', false), 'failed', 'complete: ok=false fails the run');
select is((select state from public.publish_runs where id = (select id from ids where name = 'site')), 'failed', 'complete: run row is failed');

-- an old run is stale: it neither blocks a new start nor receives a completion
insert into public.publish_runs (targets, started_at) values ('{links}', now() - interval '20 minutes');
select isnt(public.publish_start('{links}', null), null, 'start: a run older than 15 minutes does not block');
update public.publish_runs set state = 'failed' where state = 'building' and started_at > now() - interval '1 minute';
select is(public.publish_complete('links', true), null, 'complete: a stale run is ignored');

select ok(not has_function_privilege('authenticated', 'public.publish_complete(text, boolean)', 'execute')
  and not has_function_privilege('authenticated', 'public.publish_start(text[], uuid)', 'execute')
  and has_function_privilege('service_role', 'public.publish_complete(text, boolean)', 'execute'), 'execute: service_role only');

select * from finish();
rollback;
