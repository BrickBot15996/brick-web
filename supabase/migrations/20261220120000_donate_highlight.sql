-- Highlighted donation items: a short bilingual tag shown on the card. An item is highlighted iff it has the text
-- (null = not highlighted). Highlighted items come first, on the site and in the CMS; `sort` orders within each group.

alter table public.funding_items add column highlight jsonb;
alter table public.funding_items add constraint funding_items_highlight check (highlight is null
  or (public.is_bilingual(highlight) and btrim(highlight ->> 'en') <> '' and btrim(highlight ->> 'ro') <> ''));

grant select (highlight) on public.funding_items to anon;

drop index public.funding_items_sort_idx;
create index funding_items_order_idx on public.funding_items ((highlight is null), sort, id);

-- Same waterfall as before; only the pool order changed, so "from the top down" holds with highlighted items on top.
-- Waterfall. Each published item first takes its own money (offline_cents + donations earmarked to it), capped at its
-- goal. The excess, every un-earmarked donation and donations earmarked to an unpublished item form one pool, which
-- fills the remaining need of open items in (highlighted first, sort, id) order. A 'bought' item counts as funded; its own money is
-- still capped at the goal, so it never drains the pool. Security definer: donations has no public read.
create or replace function public.funding_progress() returns jsonb
language sql stable security definer set search_path = '' as $$
  with it as (
    select i.id, i.sort, i.status, (i.highlight is null) as plain,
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
    select f.id, f.sort, f.plain, f.goal, f.status,
      case when f.status = 'bought' then f.goal
        else f.used + greatest(0, least(f.open_need,
          (select pool from tot) - coalesce(sum(f.open_need) over (order by f.plain, f.sort, f.id rows between unbounded preceding and 1 preceding), 0)))
      end as raised
    from filled f
  )
  select jsonb_build_object(
    'season_goal_cents', coalesce((select sum(goal) from fin), 0),
    'raised_cents', (select raised from tot),
    'donors', (select count(*) from public.donations),
    'items_total', (select count(*) from fin),
    'items_paid', (select count(*) from fin where raised >= goal),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'raised_cents', raised, 'funded', raised >= goal) order by plain, sort, id) from fin), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(jsonb_build_object('name', r.donor_name, 'amount_cents', r.amount_cents, 'item_id', r.item_id, 'created_at', r.created_at) order by r.created_at desc)
      from (select * from public.donations where donor_name is not null order by created_at desc limit 8) r), '[]'::jsonb)
  );
$$;
