-- Donation site (apps/donate): the season catalogue, raw donations and the live funding progress.
-- Contract: docs/backend.md "Donations". Money flows: Stripe -> stripe-webhook -> donations; the site reads
-- funding_progress() live and the catalogue (funding_*) at build time.

-- ───────────────────────── a third publish target ─────────────────────────

alter table public.publish_runs drop constraint publish_runs_targets_check;
alter table public.publish_runs add constraint publish_runs_targets_check
  check (targets <> '{}' and targets <@ array['website', 'links', 'donate']);
alter table public.publish_runs drop constraint publish_runs_completed_check;
alter table public.publish_runs add constraint publish_runs_completed_check
  check (completed <@ array['website', 'links', 'donate']);
alter table public.publish_tables drop constraint publish_tables_target_check;
alter table public.publish_tables add constraint publish_tables_target_check
  check (target in ('website', 'links', 'donate'));

-- drop_budget left its tables registered, which broke the seed's "disable trg_audit" loop on a fresh reset.
delete from public.publish_tables where table_name in ('budget_lines', 'season_budgets');

-- Same body as core.sql, with the third target in the loop.
create or replace function public.publish_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  last_run public.publish_runs;
  last_live public.publish_runs;
  v_state text;
  v_waiting jsonb := '{}'::jsonb;
  t text;
  since timestamptz;
begin
  if not public.has_any_cms() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into last_run from public.publish_runs order by started_at desc limit 1;
  select * into last_live from public.publish_runs where state = 'live' order by started_at desc limit 1;
  v_state := case
    when last_run.id is null then 'live'
    when last_run.state = 'building' and last_run.started_at < now() - interval '15 minutes' then 'failed'
    else last_run.state end;

  foreach t in array array['website', 'links', 'donate'] loop
    select coalesce(max(r.started_at), '-infinity'::timestamptz) into since
    from public.publish_runs r where r.state = 'live' and t = any (r.targets);
    v_waiting := v_waiting || jsonb_build_object(t, (
      select count(*) from public.audit_log a
      where a.at > since
        and exists (select 1 from public.publish_tables p where p.table_name = a.table_name and p.target = t)));
  end loop;

  return jsonb_build_object(
    'state', v_state,
    'lastPublishedAt', last_live.finished_at,
    'lastDurationSec', last_live.duration_sec,
    'targets', to_jsonb(coalesce(last_run.targets, '{}'::text[])),
    'startedAt', case when v_state = 'building' then last_run.started_at end,
    'waiting', v_waiting
  );
end $$;

-- ───────────────────────── tables ─────────────────────────

create table public.funding_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name jsonb not null,                                   -- {en, ro}
  sort int not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid references public.members (user_id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (user_id) on delete set null
);

create table public.funding_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.funding_categories (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name jsonb not null,                                   -- {en, ro}
  description jsonb,                                     -- {en, ro}, one or two sentences
  image text,                                            -- a CDN key (packages/content media.ts)
  kind text not null check (kind in ('unit', 'single')),
  unit_price_cents int,
  unit_label jsonb,                                      -- {en: "each", ro: "bucata"}
  quantity int,
  price_cents int,
  offline_cents int not null default 0 check (offline_cents >= 0),   -- raised outside Stripe (Form 230, transfer, sponsor)
  status text not null default 'open' check (status in ('open', 'bought')),
  bought_on date,
  sort int not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  created_by uuid references public.members (user_id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (user_id) on delete set null,
  constraint funding_items_unit_fields check (kind <> 'unit'
    or (unit_price_cents > 0 and quantity > 0 and unit_label is not null and price_cents is null)),
  constraint funding_items_single_fields check (kind <> 'single'
    or (price_cents > 0 and unit_price_cents is null and quantity is null and unit_label is null))
);
create index funding_items_category_idx on public.funding_items (category_id);
create index funding_items_sort_idx on public.funding_items (sort, id);

-- Written only by the stripe-webhook function (service role). May hold a donor's chosen display name.
create table public.donations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  stripe_session_id text not null unique,
  amount_cents int not null check (amount_cents > 0),
  currency text not null default 'eur',
  item_id uuid references public.funding_items (id) on delete set null,
  donor_name text,
  locale text
);
create index donations_created_idx on public.donations (created_at desc);
create index donations_item_idx on public.donations (item_id);

select public.enable_content('public.funding_categories', 'donate');
select public.enable_content('public.funding_items', 'donate');

-- ───────────────────────── privileges and policies ─────────────────────────

revoke all on public.funding_categories, public.funding_items, public.donations from anon, authenticated;

grant select, insert, update, delete on public.funding_categories, public.funding_items to authenticated;
grant select on public.donations to authenticated;

-- anon: column-level, published items only; no offline_cents and no audit columns (docs/backend.md §4).
grant select (id, slug, name, sort) on public.funding_categories to anon;
grant select (id, category_id, slug, name, description, image, kind, unit_price_cents, unit_label, quantity,
  price_cents, status, bought_on, sort, published) on public.funding_items to anon;

create policy funding_categories_public on public.funding_categories for select to anon using (true);
create policy funding_items_public on public.funding_items for select to anon using (published);

create policy funding_categories_website on public.funding_categories for all to authenticated
  using (public.has_permission('cms.website')) with check (public.has_permission('cms.website'));
create policy funding_items_website on public.funding_items for all to authenticated
  using (public.has_permission('cms.website')) with check (public.has_permission('cms.website'));

alter table public.donations enable row level security;
create policy donations_select on public.donations for select to authenticated
  using (public.has_permission('cms.website'));

-- ───────────────────────── funding progress ─────────────────────────

-- Waterfall. Each published item first takes its own money (offline_cents + donations earmarked to it), capped at its
-- goal. The excess, every un-earmarked donation and donations earmarked to an unpublished item form one pool, which
-- fills the remaining need of open items in (sort, id) order. A 'bought' item counts as funded; its own money is
-- still capped at the goal, so it never drains the pool. Security definer: donations has no public read.
create function public.funding_progress() returns jsonb
language sql stable security definer set search_path = '' as $$
  with it as (
    select i.id, i.sort, i.status,
      case i.kind when 'unit' then i.unit_price_cents::bigint * i.quantity else i.price_cents::bigint end as goal,
      i.offline_cents + coalesce((select sum(d.amount_cents) from public.donations d where d.item_id = i.id), 0) as own
    from public.funding_items i where i.published
  ),
  used as (
    select *, least(goal, own) as used, goal - least(goal, own) as need from it
  ),
  tot as (
    select
      d.total + o.total as raised,
      d.total + o.total - coalesce((select sum(used) from used), 0) as pool
    from (select coalesce(sum(amount_cents), 0)::bigint as total from public.donations) d,
         (select coalesce(sum(offline_cents), 0)::bigint as total from public.funding_items where published) o
  ),
  filled as (
    select u.*,
      case when u.status = 'bought' then 0 else u.need end as open_need
    from used u
  ),
  fin as (
    select f.id, f.sort, f.goal, f.status,
      case when f.status = 'bought' then f.goal
        else f.used + greatest(0, least(f.open_need,
          (select pool from tot) - coalesce(sum(f.open_need) over (order by f.sort, f.id rows between unbounded preceding and 1 preceding), 0)))
      end as raised
    from filled f
  )
  select jsonb_build_object(
    'season_goal_cents', coalesce((select sum(goal) from fin), 0),
    'raised_cents', (select raised from tot),
    'donors', (select count(*) from public.donations),
    'items_total', (select count(*) from fin),
    'items_paid', (select count(*) from fin where raised >= goal),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'raised_cents', raised, 'funded', raised >= goal) order by sort, id) from fin), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(jsonb_build_object('name', r.donor_name, 'amount_cents', r.amount_cents, 'item_id', r.item_id, 'created_at', r.created_at) order by r.created_at desc)
      from (select * from public.donations where donor_name is not null order by created_at desc limit 8) r), '[]'::jsonb)
  );
$$;

revoke execute on function public.funding_progress() from public, anon, authenticated;
grant execute on function public.funding_progress() to anon, authenticated, service_role;
