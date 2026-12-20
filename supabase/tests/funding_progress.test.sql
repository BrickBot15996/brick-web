-- funding_progress(): the waterfall (own money first, excess and un-earmarked money into the pool, pool by sort order),
-- bought and unpublished items, and who may read what. Runs on an empty funding_* state inside a rolled-back transaction.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

delete from public.donations;
delete from public.funding_items;
delete from public.funding_categories;

insert into public.funding_categories (id, slug, name) values ('c0000000-0000-0000-0000-000000000001', 'cat', '{"en":"Cat","ro":"Cat"}');

-- goals: A 1000, B 2000 (unit 500 x 4), C 3000, D 500 (bought), E 4000 (unpublished)
insert into public.funding_items (id, category_id, slug, name, kind, price_cents, unit_price_cents, quantity, unit_label, status, sort, published, offline_cents) values
  ('a0000000-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 'a', '{"en":"A","ro":"A"}', 'single', 1000, null, null, null, 'open', 1, true, 0),
  ('a0000000-0000-0000-0000-00000000000b', 'c0000000-0000-0000-0000-000000000001', 'b', '{"en":"B","ro":"B"}', 'unit', null, 500, 4, '{"en":"each","ro":"bucata"}', 'open', 2, true, 0),
  ('a0000000-0000-0000-0000-00000000000c', 'c0000000-0000-0000-0000-000000000001', 'c', '{"en":"C","ro":"C"}', 'single', 3000, null, null, null, 'open', 3, true, 0),
  ('a0000000-0000-0000-0000-00000000000d', 'c0000000-0000-0000-0000-000000000001', 'd', '{"en":"D","ro":"D"}', 'single', 500, null, null, null, 'bought', 4, true, 0),
  ('a0000000-0000-0000-0000-00000000000e', 'c0000000-0000-0000-0000-000000000001', 'e', '{"en":"E","ro":"E"}', 'single', 4000, null, null, null, 'open', 5, false, 0);

create function pg_temp.raised(p_item text) returns bigint language sql as $$
  select (e ->> 'raised_cents')::bigint from jsonb_array_elements(public.funding_progress() -> 'items') e
  where e ->> 'id' = 'a0000000-0000-0000-0000-00000000000' || p_item $$;
create function pg_temp.funded(p_item text) returns boolean language sql as $$
  select (e ->> 'funded')::boolean from jsonb_array_elements(public.funding_progress() -> 'items') e
  where e ->> 'id' = 'a0000000-0000-0000-0000-00000000000' || p_item $$;

-- empty
select is((public.funding_progress() ->> 'season_goal_cents')::int, 6500, 'goal: sum of published items (unpublished E excluded)');
select is((public.funding_progress() ->> 'items_total')::int, 4, 'items_total: published only');
select is((public.funding_progress() ->> 'items_paid')::int, 1, 'items_paid: the bought item counts with no money');
select is(pg_temp.raised('d'), 500::bigint, 'bought: raised equals its goal');
select is(jsonb_array_length(public.funding_progress() -> 'items'), 4, 'unpublished item is not listed');

-- earmark within goal
insert into public.donations (stripe_session_id, amount_cents, item_id) values ('t1', 400, 'a0000000-0000-0000-0000-00000000000a');
select is(pg_temp.raised('a'), 400::bigint, 'earmark within goal: stays on the item');
select is(pg_temp.raised('b'), 0::bigint, 'earmark within goal: nothing flows on');
select is(pg_temp.funded('a'), false, 'earmark within goal: not funded yet');

-- earmark overflow into the next open item
insert into public.donations (stripe_session_id, amount_cents, item_id) values ('t2', 1100, 'a0000000-0000-0000-0000-00000000000a');
select is(pg_temp.raised('a'), 1000::bigint, 'overflow: A capped at its goal');
select ok(pg_temp.funded('a'), 'overflow: A funded');
select is(pg_temp.raised('b'), 500::bigint, 'overflow: the 500 excess fills B');

-- pool fills in sort order, skipping the bought item, and spills over
insert into public.donations (stripe_session_id, amount_cents, item_id, donor_name) values ('t3', 2000, null, 'Ana');
select is(pg_temp.raised('b'), 2000::bigint, 'pool: B filled first (sort order)');
select ok(pg_temp.funded('b'), 'pool: B funded');
select is(pg_temp.raised('c'), 500::bigint, 'pool: the rest spills into C');

-- earmark on the bought item is consumed up to its goal; the excess flows on
insert into public.donations (stripe_session_id, amount_cents, item_id) values ('t4', 700, 'a0000000-0000-0000-0000-00000000000d');
select is(pg_temp.raised('c'), 700::bigint, 'bought: earmark beyond its goal (200) joins the pool');
-- offline money counts like an earmark, and a donation to an unpublished item joins the pool
update public.funding_items set offline_cents = 300 where id = 'a0000000-0000-0000-0000-00000000000c';
insert into public.donations (stripe_session_id, amount_cents, item_id) values ('t5', 1000, 'a0000000-0000-0000-0000-00000000000e');
select is(pg_temp.raised('c'), 2000::bigint, 'offline + pool: C = 300 own + 1700 pool (pool 3700 = 500 + 200 + 1000 + 2000 minus 2000 for B)');

select is((public.funding_progress() ->> 'raised_cents')::int, 5500, 'raised: all donations (5200) + offline of published items (300)');
select is((public.funding_progress() ->> 'donors')::int, 5, 'donors: count of donations');
select is(public.funding_progress() #>> '{recent,0,name}', 'Ana', 'recent: only donations with a name');
select is(jsonb_array_length(public.funding_progress() -> 'recent'), 1, 'recent: anonymous donations left out');

select ok(not has_table_privilege('anon', 'public.donations', 'select') and has_function_privilege('anon', 'public.funding_progress()', 'execute'),
  'anon: no raw donations, but funding_progress()');

-- highlighted items go first in the pool, whatever their sort: reset to a clean pool, make C (sort 3) highlighted
delete from public.donations;
update public.funding_items set offline_cents = 0;
update public.funding_items set highlight = '{"en":"Most needed","ro":"Cel mai necesar"}' where id = 'a0000000-0000-0000-0000-00000000000c';
insert into public.donations (stripe_session_id, amount_cents) values ('h1', 2500);
select is(pg_temp.raised('c'), 2500::bigint, 'highlight: the pool fills highlighted C (sort 3) before A (sort 1)');
select is(pg_temp.raised('a'), 0::bigint, 'highlight: A gets nothing while C is open');
select is(public.funding_progress() #>> '{items,0,id}', 'a0000000-0000-0000-0000-00000000000c', 'highlight: listed first');

select * from finish();
rollback;
