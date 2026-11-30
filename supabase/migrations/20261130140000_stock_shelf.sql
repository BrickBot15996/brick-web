-- Stock: a part has one shelf, and there are exactly four fixed buckets (available, in use, broken, in shipment).
-- (owner, 2026-11-30: "all parts of the same kind live in the same place"). Contract: docs/backend.md "Stock".
--
-- stock_parts gains `location` (the shelf); stock_lots loses it, so a lot is the pieces of one part in one status
-- (from one shipment, if imported). stock_events keeps from_location/to_location: old history and the new shelf-change
-- events use them. The RPC signatures change, so the old ones are dropped and recreated.

-- ───────────────────────── the shelf ─────────────────────────

alter table public.stock_parts
  add column location text check (location is null or (location = btrim(location) and location <> ''));

-- Backfill: the location of the part's largest lot (ties: available first).
update public.stock_parts p set location = x.location
from (
  select distinct on (l.part_id) l.part_id, l.location
  from public.stock_lots l
  where l.location is not null
  order by l.part_id, l.quantity desc, (l.status <> 'available'), l.id
) x
where x.part_id = p.id;

-- ───────────────────────── collapse the lots ─────────────────────────

-- Lots that differed only by location become one lot: the lowest id keeps the summed quantity.
update public.stock_lots l set quantity = g.qty
from (select min(id) as keep_id, sum(quantity)::int as qty
      from public.stock_lots group by part_id, status, batch_id having count(*) > 1) g
where l.id = g.keep_id;

delete from public.stock_lots l
where exists (select 1 from public.stock_lots k
              where k.part_id = l.part_id and k.status = l.status and k.batch_id is not distinct from l.batch_id and k.id < l.id);

drop view public.stock_buckets;
alter table public.stock_lots drop constraint stock_lots_key;
alter table public.stock_lots drop column location;
alter table public.stock_lots add constraint stock_lots_key unique nulls not distinct (part_id, status, batch_id);

-- ───────────────────────── drop the old signatures ─────────────────────────

drop function public.stock_add(text, text, int, public.stock_status, text);
drop function public.stock_set_buckets(bigint, jsonb);
drop function public.stock_move(bigint, public.stock_status, text, int, public.stock_status, text, text);
drop function public.stock_update_part(bigint, text, text);
drop function public.stock_import(text, jsonb);
drop function public.stock_delete_part(bigint);
drop function public.stock_delete_type(bigint);
drop function public.stock_batch_set_status(uuid, public.stock_status);
drop function public._stock_merge_part(bigint, bigint, text);
drop function public._stock_consume(bigint, public.stock_status, text, int);
drop function public._stock_bucket_qty(bigint, public.stock_status, text);
drop function public._stock_put_lot(bigint, public.stock_status, text, int, uuid);

-- ───────────────────────── internal helpers (no grants) ─────────────────────────

-- Adds pieces to the lot with this key, creating it if needed.
create function public._stock_put_lot(p_part bigint, p_status public.stock_status, p_qty int,
  p_batch uuid, out lot_id bigint, out merged boolean)
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.stock_lots (part_id, status, quantity, batch_id)
  values (p_part, p_status, p_qty, p_batch)
  on conflict on constraint stock_lots_key do update set quantity = public.stock_lots.quantity + excluded.quantity
  returning id, (xmax <> 0) into lot_id, merged;
end $$;

-- Pieces in one bucket (part, status), summed across shipments.
create function public._stock_bucket_qty(p_part bigint, p_status public.stock_status) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(quantity), 0)::int from public.stock_lots where part_id = p_part and status = p_status;
$$;

-- Takes p_qty pieces out of a bucket: the lot without a shipment first, then shipment lots, newest shipment first.
-- Lots that reach 0 are deleted. Returns what was taken per lot's shipment. The caller checks the total beforehand.
create function public._stock_consume(p_part bigint, p_status public.stock_status, p_qty int)
returns table (batch_id uuid, taken int)
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_left int := p_qty;
  v_take int;
begin
  for r in
    select l.id, l.quantity, l.batch_id as bid
    from public.stock_lots l left join public.stock_batches b on b.id = l.batch_id
    where l.part_id = p_part and l.status = p_status
    order by (l.batch_id is not null), b.created_at desc nulls last, l.id
    for update of l
  loop
    exit when v_left <= 0;
    v_take := least(r.quantity, v_left);
    if v_take = r.quantity then
      delete from public.stock_lots where id = r.id;
    else
      update public.stock_lots set quantity = quantity - v_take where id = r.id;
    end if;
    v_left := v_left - v_take;
    batch_id := r.bid; taken := v_take;
    return next;
  end loop;
  if v_left > 0 then
    raise exception 'Not enough pieces in that bucket' using errcode = '22023';
  end if;
end $$;

-- Moves every lot of p_src into p_dst (lots merge on their key), then deletes p_src. The survivor keeps its shelf, or
-- takes the source's if it has none. Logs one `merged` event.
create function public._stock_merge_part(p_src bigint, p_dst bigint, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.stock_lots;
  v_src text;
  v_dst text;
  v_pieces int := 0;
begin
  select name into v_src from public.stock_parts where id = p_src;
  select name into v_dst from public.stock_parts where id = p_dst;
  for r in select * from public.stock_lots where part_id = p_src loop
    perform public._stock_put_lot(p_dst, r.status, r.quantity, r.batch_id);
    v_pieces := v_pieces + r.quantity;
  end loop;
  update public.stock_parts set location = (select location from public.stock_parts where id = p_src)
    where id = p_dst and location is null;
  perform public._stock_log('merged', p_dst, v_dst, v_pieces, null, null, null, null, null,
    jsonb_build_object('from_part_id', p_src, 'from_name', v_src, 'reason', p_reason));
  delete from public.stock_parts where id = p_src;
end $$;

-- ───────────────────────── rpc ─────────────────────────

-- Adds pieces of a part. Finds or creates the part (type by name, blank = untyped; an unknown type is an error that
-- lists the valid ones) and adds to the matching lot or creates it. Quantity 0 only creates the part. p_location is the
-- part's shelf: set on a new part, and on an existing part only if it has none yet; it never makes a second part.
-- Returns { part_id, merged, created }.
create function public.stock_add(p_name text, p_type text, p_quantity int, p_status public.stock_status default 'available',
  p_location text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_type bigint;
  v_part bigint;
  v_existed boolean;
  v_name text := btrim(coalesce(p_name, ''));
  v_lot record;
  v_part_name text;
  v_shelf text := public._stock_loc(p_location);
  v_shelf_set text;
begin
  perform public._stock_guard();
  if v_name = '' then raise exception 'Name is required' using errcode = '22023'; end if;
  if p_quantity is null or p_quantity < 0 then raise exception 'Quantity must be a non-negative whole number' using errcode = '22023'; end if;
  v_type := public._stock_type_id(p_type);
  v_part := public._stock_find_part(v_name, v_type, false);
  v_existed := v_part is not null;
  if not v_existed then v_part := public._stock_find_part(v_name, v_type, true); end if;
  select name into v_part_name from public.stock_parts where id = v_part;
  -- the shelf, only if the part has none
  update public.stock_parts set location = v_shelf where id = v_part and location is null and v_shelf is not null
    returning location into v_shelf_set;
  if p_quantity = 0 then
    if not v_existed then
      perform public._stock_log('added', v_part, v_part_name, 0, null, p_status, null, v_shelf_set, null,
        jsonb_build_object('type', (select name from public.stock_types where id = v_type)));
    elsif v_shelf_set is not null then
      perform public._stock_log('edited', v_part, v_part_name, null, null, null, null, v_shelf_set, null, jsonb_build_object(
        'before', jsonb_build_object('name', v_part_name, 'type', (select name from public.stock_types where id = v_type), 'location', null),
        'after', jsonb_build_object('name', v_part_name, 'type', (select name from public.stock_types where id = v_type), 'location', v_shelf_set)));
    end if;
    return jsonb_build_object('part_id', v_part, 'merged', false, 'created', not v_existed);
  end if;
  select * into v_lot from public._stock_put_lot(v_part, p_status, p_quantity, null);
  perform public._stock_log(case when v_lot.merged then 'merged' else 'added' end, v_part, v_part_name, p_quantity,
    null, p_status, null, v_shelf_set, null,
    jsonb_build_object('type', (select name from public.stock_types where id = v_type), 'new_part', not v_existed));
  return jsonb_build_object('part_id', v_part, 'merged', v_lot.merged, 'created', not v_existed);
end $$;

-- The bucket sheet's Save. A bucket is (part, status), summed across shipments.
-- p_changes: [{ status, quantity, expected? }], quantity = the new total of the bucket. `expected` is the
-- total the editor started from; if the stored total differs the whole call fails (PT409) so teammates never
-- overwrite each other. The difference is applied as a delta: pieces added go to the lot without a shipment (created
-- if needed); pieces removed come from that lot first, then from shipment lots, newest shipment first. One
-- `adjusted` event per changed bucket. Returns { part_id, changed, total }.
create function public.stock_set_buckets(p_part_id bigint, p_changes jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c jsonb;
  v_part public.stock_parts;
  v_status public.stock_status;
  v_new int;
  v_old int;
  v_changed int := 0;
begin
  perform public._stock_guard();
  select * into v_part from public.stock_parts where id = p_part_id for update;
  if not found then raise exception 'Part not found' using errcode = 'PT404'; end if;
  if jsonb_typeof(p_changes) is distinct from 'array' then
    raise exception 'Changes must be an array' using errcode = '22023';
  end if;

  for c in select * from jsonb_array_elements(p_changes) loop
    if jsonb_typeof(c -> 'quantity') is distinct from 'number' or (c ->> 'quantity') !~ '^[0-9]+$' then
      raise exception 'Quantity must be a non-negative whole number' using errcode = '22023';
    end if;
    if nullif(c ->> 'status', '') is null then raise exception 'Status is required' using errcode = '22023'; end if;
    v_new := (c ->> 'quantity')::int;
    v_status := (c ->> 'status')::public.stock_status;
    v_old := public._stock_bucket_qty(p_part_id, v_status);
    if jsonb_typeof(c -> 'expected') = 'number' and (c ->> 'expected')::int <> v_old then
      raise exception 'Someone else changed this part. Reload and try again.' using errcode = 'PT409';
    end if;
    if v_new = v_old then continue; end if;
    if v_new > v_old then
      perform public._stock_put_lot(p_part_id, v_status, v_new - v_old, null);
    else
      perform public._stock_consume(p_part_id, v_status, v_old - v_new);
    end if;
    v_changed := v_changed + 1;
    perform public._stock_log('adjusted', p_part_id, v_part.name, v_new - v_old, null, v_status, null, null, null,
      jsonb_build_object('from', v_old, 'to', v_new));
  end loop;

  return jsonb_build_object('part_id', p_part_id, 'changed', v_changed,
    'total', (select coalesce(sum(quantity), 0) from public.stock_lots where part_id = p_part_id));
end $$;

-- Moves p_quantity pieces of a bucket (part, from status; all of them is fine) to another status and/or to the
-- same-named part under another type (p_to_type: null keeps the type, '' makes it untyped, a name picks that type).
-- p_to_status null keeps the status. Moving to the same status and type is an error. Pieces are taken in the order
-- stock_set_buckets removes them, and each portion keeps its own shipment when it lands (so one move can make several
-- lots). A part created by a retype takes the source's shelf. Returns { part_id, to_part_id }.
create function public.stock_move(p_part_id bigint, p_from_status public.stock_status, p_quantity int,
  p_to_status public.stock_status, p_to_type text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_part public.stock_parts;
  v_have int;
  v_to_part bigint;
  v_to_type bigint;
  v_to_status public.stock_status;
  r record;
  v_merged boolean := false;
  v_put record;
begin
  perform public._stock_guard();
  select * into v_part from public.stock_parts where id = p_part_id for update;
  if not found then raise exception 'Part not found' using errcode = 'PT404'; end if;
  v_have := public._stock_bucket_qty(p_part_id, p_from_status);
  if v_have = 0 then raise exception 'Nothing in that bucket' using errcode = 'PT404'; end if;
  if p_quantity is null or p_quantity <= 0 or p_quantity > v_have then
    raise exception 'Quantity must be between 1 and %', v_have using errcode = '22023';
  end if;
  v_to_status := coalesce(p_to_status, p_from_status);
  if p_to_type is null then v_to_type := v_part.type_id; else v_to_type := public._stock_type_id(p_to_type); end if;
  if v_to_type is not distinct from v_part.type_id and v_to_status = p_from_status then
    raise exception 'Nothing to move: pick another status or type' using errcode = '22023';
  end if;
  v_to_part := public._stock_find_part(v_part.name, v_to_type, true);
  if v_to_part <> p_part_id then
    update public.stock_parts set location = v_part.location where id = v_to_part and location is null;
  end if;

  for r in select * from public._stock_consume(p_part_id, p_from_status, p_quantity) loop
    select * into v_put from public._stock_put_lot(v_to_part, v_to_status, r.taken, r.batch_id);
    v_merged := v_merged or v_put.merged;
  end loop;
  perform public._stock_log('moved', v_to_part, v_part.name, p_quantity, p_from_status, v_to_status, null, null,
    null, jsonb_build_object(
      'from_part_id', p_part_id,
      'from_type', (select name from public.stock_types where id = v_part.type_id),
      'to_type', (select name from public.stock_types where id = v_to_type),
      'merged', v_merged));
  return jsonb_build_object('part_id', p_part_id, 'to_part_id', v_to_part);
end $$;

-- Renames, retypes and/or moves a part to another shelf (blank type = untyped, blank shelf = no shelf). If another
-- part already has that name and type, all lots merge into it and this part is deleted; the survivor keeps its shelf,
-- or takes this part's (the one just typed) if it has none. Returns { part_id, merged } (part_id is the survivor).
create function public.stock_update_part(p_part_id bigint, p_name text, p_type text, p_location text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_part public.stock_parts;
  v_name text := btrim(coalesce(p_name, ''));
  v_type bigint;
  v_other bigint;
  v_shelf text := public._stock_loc(p_location);
  v_shelf_changed boolean;
begin
  perform public._stock_guard();
  select * into v_part from public.stock_parts where id = p_part_id for update;
  if not found then raise exception 'Part not found' using errcode = 'PT404'; end if;
  if v_name = '' then raise exception 'Name is required' using errcode = '22023'; end if;
  v_type := public._stock_type_id(p_type);
  select id into v_other from public.stock_parts
    where lower(name) = lower(v_name) and type_id is not distinct from v_type and id <> p_part_id;
  if v_other is not null then
    update public.stock_parts set location = v_shelf where id = p_part_id;
    perform public._stock_merge_part(p_part_id, v_other, 'edit');
    return jsonb_build_object('part_id', v_other, 'merged', true);
  end if;
  v_shelf_changed := v_shelf is distinct from v_part.location;
  if v_name <> v_part.name or v_type is distinct from v_part.type_id or v_shelf_changed then
    update public.stock_parts set name = v_name, type_id = v_type, location = v_shelf where id = p_part_id;
    perform public._stock_log('edited', p_part_id, v_name, null, null, null,
      case when v_shelf_changed then v_part.location end, case when v_shelf_changed then v_shelf end, null, jsonb_build_object(
      'before', jsonb_build_object('name', v_part.name, 'type', (select name from public.stock_types where id = v_part.type_id), 'location', v_part.location),
      'after', jsonb_build_object('name', v_name, 'type', (select name from public.stock_types where id = v_type), 'location', v_shelf)));
  end if;
  return jsonb_build_object('part_id', p_part_id, 'merged', false);
end $$;

create function public.stock_delete_part(p_part_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_part public.stock_parts;
  v_lots jsonb;
  v_pieces int;
begin
  perform public._stock_guard();
  select * into v_part from public.stock_parts where id = p_part_id for update;
  if not found then raise exception 'Part not found' using errcode = 'PT404'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('status', status, 'quantity', quantity)), '[]'::jsonb),
         coalesce(sum(quantity), 0)
    into v_lots, v_pieces from public.stock_lots where part_id = p_part_id;
  perform public._stock_log('deleted', p_part_id, v_part.name, v_pieces, null, null, null, null, null,
    jsonb_build_object('type', (select name from public.stock_types where id = v_part.type_id),
      'location', v_part.location, 'lots', v_lots));
  delete from public.stock_parts where id = p_part_id;
  return jsonb_build_object('part_id', p_part_id, 'pieces', v_pieces);
end $$;

-- Deletes a type; its parts become untyped. A part that then collides with an untyped part of the same name merges
-- into it (the survivor keeps its shelf, or takes the source's). Returns { type_id, untyped, merged }.
create function public.stock_delete_type(p_type_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_type public.stock_types;
  r public.stock_parts;
  v_other bigint;
  v_untyped int := 0;
  v_merged int := 0;
begin
  perform public._stock_guard();
  select * into v_type from public.stock_types where id = p_type_id for update;
  if not found then raise exception 'Type not found' using errcode = 'PT404'; end if;
  for r in select * from public.stock_parts where type_id = p_type_id order by id loop
    select id into v_other from public.stock_parts where lower(name) = lower(r.name) and type_id is null;
    if v_other is not null then
      perform public._stock_merge_part(r.id, v_other, 'type deleted');
      v_merged := v_merged + 1;
    else
      update public.stock_parts set type_id = null where id = r.id;
      v_untyped := v_untyped + 1;
    end if;
  end loop;
  delete from public.stock_types where id = p_type_id;
  perform public._stock_log('type_deleted', null, null, null, null, null, null, null, null,
    jsonb_build_object('name', v_type.name, 'untyped', v_untyped, 'merged', v_merged));
  return jsonb_build_object('type_id', p_type_id, 'untyped', v_untyped, 'merged', v_merged);
end $$;

-- CSV import. p_rows: [{ name, quantity, tag?, status?, location? }] parsed by the client (header = CSV row 1, so the
-- first data row is row 2). A missing tag is Misc, an unknown tag is created, status is normalised (case, spaces and
-- dashes) and defaults to available. `location` is the shelf: it sets the shelf of new parts and of parts without one.
-- All rows are checked before anything is written; errors read `Row N: …`. Pieces of the same part and status inside
-- one import merge. Returns { batch_id, imported }.
create function public.stock_import(p_label text, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  r jsonb;
  i int := 0;
  n int;
  v_name text;
  v_qty int;
  v_tag text;
  v_status_raw text;
  v_status public.stock_status;
  v_batch uuid;
  v_type bigint;
  v_part bigint;
  v_created_parts bigint[] := '{}';
  v_total int := 0;
  v_shelf text;
begin
  perform public._stock_guard();
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'CSV has no data rows' using errcode = '22023';
  end if;
  -- pass 1: validate
  for r in select * from jsonb_array_elements(p_rows) loop
    n := i + 2; i := i + 1;
    if jsonb_typeof(r) is distinct from 'object' then raise exception 'Row %: not a row', n using errcode = '22023'; end if;
    if nullif(btrim(coalesce(r ->> 'name', '')), '') is null then raise exception 'Row %: NAME is required', n using errcode = '22023'; end if;
    if btrim(coalesce(r ->> 'quantity', '')) !~ '^[0-9]{1,9}$' then
      raise exception 'Row %: QTY must be a non-negative integer', n using errcode = '22023';
    end if;
    v_status_raw := r ->> 'status';
    if upper(regexp_replace(btrim(coalesce(v_status_raw, '')), '[ -]+', '_', 'g')) not in
       ('', 'AVAILABLE', 'IN_USE', 'BROKEN', 'IN_SHIPMENT') then
      raise exception 'Row %: unknown Status "%"', n, v_status_raw using errcode = '22023';
    end if;
  end loop;

  -- pass 2: write
  insert into public.stock_batches (label, item_count) values (nullif(btrim(coalesce(p_label, '')), ''), jsonb_array_length(p_rows))
    returning id into v_batch;
  for r in select * from jsonb_array_elements(p_rows) loop
    v_name := btrim(r ->> 'name');
    v_qty := btrim(r ->> 'quantity')::int;
    v_tag := coalesce(nullif(btrim(coalesce(r ->> 'tag', '')), ''), 'Misc');
    v_status := coalesce(nullif(lower(regexp_replace(btrim(coalesce(r ->> 'status', '')), '[ -]+', '_', 'g')), ''), 'available')::public.stock_status;
    v_shelf := public._stock_loc(r ->> 'location');
    v_type := public._stock_type_id(v_tag, true);
    v_part := public._stock_find_part(v_name, v_type, false);
    if v_part is null then
      v_part := public._stock_find_part(v_name, v_type, true);
      v_created_parts := v_created_parts || v_part;
    end if;
    if v_shelf is not null then
      update public.stock_parts set location = v_shelf where id = v_part and location is null;
    end if;
    if v_qty > 0 then
      perform public._stock_put_lot(v_part, v_status, v_qty, v_batch);
      v_total := v_total + v_qty;
    end if;
  end loop;
  perform public._stock_log('imported', null, null, v_total, null, null, null, null, v_batch, jsonb_build_object(
    'label', nullif(btrim(coalesce(p_label, '')), ''), 'rows', jsonb_array_length(p_rows), 'created_parts', to_jsonb(v_created_parts)));
  return jsonb_build_object('batch_id', v_batch, 'imported', jsonb_array_length(p_rows));
end $$;

-- Moves every lot of a shipment to p_status (lots merge where keys collide). Returns { batch_id, status, updated }.
create function public.stock_batch_set_status(p_batch_id uuid, p_status public.stock_status) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  r public.stock_lots;
  v_label text;
  v_lots int := 0;
  v_pieces int := 0;
  v_from public.stock_status[];
begin
  perform public._stock_guard();
  select label into v_label from public.stock_batches where id = p_batch_id for update;
  if not found then raise exception 'Shipment not found' using errcode = 'PT404'; end if;
  select coalesce(array_agg(distinct status), '{}') into v_from from public.stock_lots where batch_id = p_batch_id;
  for r in select * from public.stock_lots where batch_id = p_batch_id and status <> p_status order by id loop
    delete from public.stock_lots where id = r.id;
    perform public._stock_put_lot(r.part_id, p_status, r.quantity, r.batch_id);
    v_lots := v_lots + 1;
    v_pieces := v_pieces + r.quantity;
  end loop;
  perform public._stock_log('batch_status', null, null, v_pieces, null, p_status, null, null, p_batch_id,
    jsonb_build_object('label', v_label, 'lots', v_lots, 'from', to_jsonb(v_from)));
  return jsonb_build_object('batch_id', p_batch_id, 'status', p_status, 'updated', v_lots);
end $$;

-- ───────────────────────── the list view ─────────────────────────

-- One row per part with the shelf, its four buckets (always all four, in enum order, zeros included) summed across
-- shipments, and the total. security_invoker, so the stock select policies apply to the caller.
create view public.stock_buckets with (security_invoker = true) as
select p.id, p.name, p.type_id, t.name as type_name, p.location,
  greatest(p.updated_at, (select max(l.updated_at) from public.stock_lots l where l.part_id = p.id)) as updated_at,
  (
    select jsonb_agg(jsonb_build_object('status', s.status, 'quantity', coalesce(q.qty, 0)) order by s.ord)
    from unnest(enum_range(null::public.stock_status)) with ordinality as s(status, ord)
    left join (select l.status, sum(l.quantity)::int as qty from public.stock_lots l where l.part_id = p.id group by l.status) q
      on q.status = s.status
  ) as buckets,
  coalesce((select sum(l.quantity) from public.stock_lots l where l.part_id = p.id), 0)::int as total
from public.stock_parts p left join public.stock_types t on t.id = p.type_id;

-- ───────────────────────── privileges ─────────────────────────

revoke all on public.stock_buckets from anon, authenticated;
grant select on public.stock_buckets to authenticated;

revoke execute on function
  public._stock_put_lot(bigint, public.stock_status, int, uuid),
  public._stock_merge_part(bigint, bigint, text),
  public._stock_bucket_qty(bigint, public.stock_status),
  public._stock_consume(bigint, public.stock_status, int),
  public.stock_add(text, text, int, public.stock_status, text),
  public.stock_set_buckets(bigint, jsonb),
  public.stock_move(bigint, public.stock_status, int, public.stock_status, text),
  public.stock_update_part(bigint, text, text, text),
  public.stock_delete_part(bigint),
  public.stock_delete_type(bigint),
  public.stock_import(text, jsonb),
  public.stock_batch_set_status(uuid, public.stock_status)
  from public, anon, authenticated;

grant execute on function
  public.stock_add(text, text, int, public.stock_status, text),
  public.stock_set_buckets(bigint, jsonb),
  public.stock_move(bigint, public.stock_status, int, public.stock_status, text),
  public.stock_update_part(bigint, text, text, text),
  public.stock_delete_part(bigint),
  public.stock_delete_type(bigint),
  public.stock_import(text, jsonb),
  public.stock_batch_set_status(uuid, public.stock_status)
  to authenticated, service_role;
