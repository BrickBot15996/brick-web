-- Parts inventory (stock.brickbot.ro). Contract: docs/backend.md "Stock".
-- One permission (`stock`). Clients read the tables under RLS; every write goes through a security definer function
-- below so merges are atomic and the in-app history (stock_events) is complete. These tables are NOT registered for
-- publishing: nothing here feeds a public site.
--
-- Errors: 42501 not allowed · 22023 invalid input · PT404 not found · PT409 conflict or duplicate
-- (PostgREST turns PTnnn codes into that HTTP status).

-- ───────────────────────── permission ─────────────────────────

insert into public.permissions (id, label, description, sort) values
  ('stock', 'Parts inventory', 'See and change the parts inventory at stock.brickbot.ro.', 40);

-- ───────────────────────── tables ─────────────────────────

create type public.stock_status as enum ('available', 'in_use', 'broken', 'in_shipment');

create table public.stock_types (
  id bigint generated always as identity primary key,
  name text not null check (name = btrim(name) and name <> ''),
  created_at timestamptz not null default now(),
  created_by uuid references public.members (user_id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (user_id) on delete set null
);
create unique index stock_types_name_key on public.stock_types (lower(name));

-- Seed before the audit trigger exists: these are the starting set, not changes.
insert into public.stock_types (name) values ('Motor'), ('Servo'), ('Rev Control'), ('Misc');

create table public.stock_parts (
  id bigint generated always as identity primary key,
  name text not null check (name = btrim(name) and name <> ''),
  type_id bigint references public.stock_types (id) on delete set null,
  created_at timestamptz not null default now(),
  created_by uuid references public.members (user_id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (user_id) on delete set null
);
-- A part is identified by its name (case-insensitive) and its type; an untyped part is one identity too.
create unique index stock_parts_identity on public.stock_parts (lower(name), type_id) nulls not distinct;
create index stock_parts_type_idx on public.stock_parts (type_id);

-- Shipments: one row per CSV import.
create table public.stock_batches (
  id uuid primary key default gen_random_uuid(),
  label text,
  item_count int not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid references public.members (user_id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (user_id) on delete set null
);

-- A lot is the pieces of one part in one status at one place (and from one shipment, if imported).
create table public.stock_lots (
  id bigint generated always as identity primary key,
  part_id bigint not null references public.stock_parts (id) on delete cascade,
  status public.stock_status not null default 'available',
  location text check (location is null or (location = btrim(location) and location <> '')),
  quantity int not null check (quantity > 0),
  batch_id uuid references public.stock_batches (id),
  created_at timestamptz not null default now(),
  created_by uuid references public.members (user_id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (user_id) on delete set null,
  constraint stock_lots_key unique nulls not distinct (part_id, status, location, batch_id)
);
create index stock_lots_batch_idx on public.stock_lots (batch_id) where batch_id is not null;

-- In-app history. Append-only. part_id/batch_id outlive the rows they name (part_name is the snapshot).
create table public.stock_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid default auth.uid(),
  actor_email text,
  verb text not null check (verb in ('added', 'merged', 'adjusted', 'moved', 'edited', 'deleted', 'imported',
    'batch_status', 'batch_deleted', 'type_created', 'type_deleted')),
  part_id bigint references public.stock_parts (id) on delete set null,
  part_name text,
  quantity int,
  from_status public.stock_status,
  to_status public.stock_status,
  from_location text,
  to_location text,
  batch_id uuid,
  detail jsonb not null default '{}'::jsonb
);
create index stock_events_at_idx on public.stock_events (at desc);
create index stock_events_part_idx on public.stock_events (part_id, at desc);

create function public.stock_events_fill_actor() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select m.email into new.actor_email from public.members m where m.user_id = new.actor_id;
  return new;
end $$;
create trigger stock_events_fill_actor before insert on public.stock_events
  for each row execute function public.stock_events_fill_actor();

-- Append-only, except that deleting a part may null the part_id that names it.
create function public.stock_events_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.part_id is null
     and (to_jsonb(new) - 'part_id') = (to_jsonb(old) - 'part_id') then
    return new;
  end if;
  raise exception 'stock_events is append-only' using errcode = '42501';
end $$;
create trigger stock_events_no_change before update or delete on public.stock_events
  for each row execute function public.stock_events_immutable();

-- Stamps and audit (the CMS Admin → Audit log shows these). Deliberately not enable_content(): no publish target.
do $$
declare t text;
begin
  foreach t in array array['stock_types', 'stock_parts', 'stock_batches', 'stock_lots'] loop
    execute format('create trigger trg_stamp_edited before insert or update on public.%I for each row execute function public.stamp_edited()', t);
    execute format('create trigger trg_audit after insert or update or delete on public.%I for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- ───────────────────────── internal helpers (no grants) ─────────────────────────

create function public._stock_guard() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_permission('stock') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end $$;

create function public._stock_loc(p text) returns text
language sql immutable set search_path = '' as $$ select nullif(btrim(p), '') $$;

-- The type named p_name (case-insensitive), or null for a blank name. Unknown: created when p_create, else an error.
create function public._stock_type_id(p_name text, p_create boolean default false) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := nullif(btrim(p_name), '');
  v_id bigint;
begin
  if v_name is null then return null; end if;
  select id into v_id from public.stock_types where lower(name) = lower(v_name);
  if v_id is not null then return v_id; end if;
  if p_create then
    insert into public.stock_types (name) values (v_name) returning id into v_id;
    perform public._stock_log('type_created', null, null, null, null, null, null, null, null,
      jsonb_build_object('name', v_name, 'via', 'import'));
    return v_id;
  end if;
  raise exception 'Unknown type "%". Valid types: %', v_name,
    coalesce((select string_agg(name, ', ' order by name) from public.stock_types), '(none)')
    using errcode = '22023';
end $$;

create function public._stock_find_part(p_name text, p_type bigint, p_create boolean default true) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_id bigint;
begin
  if v_name = '' then raise exception 'Name is required' using errcode = '22023'; end if;
  select id into v_id from public.stock_parts where lower(name) = lower(v_name) and type_id is not distinct from p_type;
  if v_id is null and p_create then
    insert into public.stock_parts (name, type_id) values (v_name, p_type) returning id into v_id;
  end if;
  return v_id;
end $$;

-- Adds pieces to the lot with this key, creating it if needed.
create function public._stock_put_lot(p_part bigint, p_status public.stock_status, p_location text, p_qty int,
  p_batch uuid, out lot_id bigint, out merged boolean)
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.stock_lots (part_id, status, location, quantity, batch_id)
  values (p_part, p_status, public._stock_loc(p_location), p_qty, p_batch)
  on conflict on constraint stock_lots_key do update set quantity = public.stock_lots.quantity + excluded.quantity
  returning id, (xmax <> 0) into lot_id, merged;
end $$;

create function public._stock_log(p_verb text, p_part bigint, p_part_name text, p_qty int,
  p_from_status public.stock_status, p_to_status public.stock_status, p_from_loc text, p_to_loc text,
  p_batch uuid, p_detail jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.stock_events (verb, part_id, part_name, quantity, from_status, to_status, from_location, to_location, batch_id, detail)
  values (p_verb, p_part, p_part_name, p_qty, p_from_status, p_to_status, p_from_loc, p_to_loc, p_batch, coalesce(p_detail, '{}'::jsonb));
$$;

-- Pieces in one bucket (part, status, location), summed across shipments.
create function public._stock_bucket_qty(p_part bigint, p_status public.stock_status, p_location text) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(quantity), 0)::int from public.stock_lots
  where part_id = p_part and status = p_status and location is not distinct from public._stock_loc(p_location);
$$;

-- Takes p_qty pieces out of a bucket: the lot without a shipment first, then shipment lots, newest shipment first.
-- Lots that reach 0 are deleted. Returns what was taken per lot's shipment. The caller checks the total beforehand.
create function public._stock_consume(p_part bigint, p_status public.stock_status, p_location text, p_qty int)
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
    where l.part_id = p_part and l.status = p_status and l.location is not distinct from public._stock_loc(p_location)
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

-- Moves every lot of p_src into p_dst (lots merge on their key), then deletes p_src. Logs one `merged` event.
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
    perform public._stock_put_lot(p_dst, r.status, r.location, r.quantity, r.batch_id);
    v_pieces := v_pieces + r.quantity;
  end loop;
  perform public._stock_log('merged', p_dst, v_dst, v_pieces, null, null, null, null, null,
    jsonb_build_object('from_part_id', p_src, 'from_name', v_src, 'reason', p_reason));
  delete from public.stock_parts where id = p_src;
end $$;

-- ───────────────────────── rpc ─────────────────────────

-- Adds pieces of a part. Finds or creates the part (type by name, blank = untyped; an unknown type is an error that
-- lists the valid ones) and adds to the matching lot or creates it. Quantity 0 only creates the part.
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
begin
  perform public._stock_guard();
  if v_name = '' then raise exception 'Name is required' using errcode = '22023'; end if;
  if p_quantity is null or p_quantity < 0 then raise exception 'Quantity must be a non-negative whole number' using errcode = '22023'; end if;
  v_type := public._stock_type_id(p_type);
  v_part := public._stock_find_part(v_name, v_type, false);
  v_existed := v_part is not null;
  if not v_existed then v_part := public._stock_find_part(v_name, v_type, true); end if;
  select name into v_part_name from public.stock_parts where id = v_part;
  if p_quantity = 0 then
    if not v_existed then
      perform public._stock_log('added', v_part, v_part_name, 0, null, p_status, null, public._stock_loc(p_location), null,
        jsonb_build_object('type', (select name from public.stock_types where id = v_type)));
    end if;
    return jsonb_build_object('part_id', v_part, 'merged', false, 'created', not v_existed);
  end if;
  select * into v_lot from public._stock_put_lot(v_part, p_status, p_location, p_quantity, null);
  perform public._stock_log(case when v_lot.merged then 'merged' else 'added' end, v_part, v_part_name, p_quantity,
    null, p_status, null, public._stock_loc(p_location), null,
    jsonb_build_object('type', (select name from public.stock_types where id = v_type), 'new_part', not v_existed));
  return jsonb_build_object('part_id', v_part, 'merged', v_lot.merged, 'created', not v_existed);
end $$;

-- The bucket sheet's Save. A bucket is (part, status, location), summed across shipments.
-- p_changes: [{ status, location, quantity, expected? }], quantity = the new total of the bucket. `expected` is the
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
  v_loc text;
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
    v_loc := public._stock_loc(c ->> 'location');
    v_old := public._stock_bucket_qty(p_part_id, v_status, v_loc);
    if jsonb_typeof(c -> 'expected') = 'number' and (c ->> 'expected')::int <> v_old then
      raise exception 'Someone else changed this part. Reload and try again.' using errcode = 'PT409';
    end if;
    if v_new = v_old then continue; end if;
    if v_new > v_old then
      perform public._stock_put_lot(p_part_id, v_status, v_loc, v_new - v_old, null);
    else
      perform public._stock_consume(p_part_id, v_status, v_loc, v_old - v_new);
    end if;
    v_changed := v_changed + 1;
    perform public._stock_log('adjusted', p_part_id, v_part.name, v_new - v_old, null, v_status, null, v_loc, null,
      jsonb_build_object('from', v_old, 'to', v_new));
  end loop;

  return jsonb_build_object('part_id', p_part_id, 'changed', v_changed,
    'total', (select coalesce(sum(quantity), 0) from public.stock_lots where part_id = p_part_id));
end $$;

-- Moves p_quantity pieces of a bucket (part, from status, from location; all of them is fine) to another status and/or
-- place, and optionally to the same-named part under another type (p_to_type: null keeps the type, '' makes it
-- untyped, a name picks that type). p_to_status null keeps the status; p_to_location is the destination (blank = no
-- location). Pieces are taken in the order stock_set_buckets removes them, and each portion keeps its own shipment
-- when it lands (so one move can make several lots). Returns { part_id, to_part_id }.
create function public.stock_move(p_part_id bigint, p_from_status public.stock_status, p_from_location text,
  p_quantity int, p_to_status public.stock_status, p_to_location text, p_to_type text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_part public.stock_parts;
  v_have int;
  v_from_loc text := public._stock_loc(p_from_location);
  v_to_part bigint;
  v_to_type bigint;
  v_to_status public.stock_status;
  v_to_loc text := public._stock_loc(p_to_location);
  r record;
  v_merged boolean := false;
  v_put record;
begin
  perform public._stock_guard();
  select * into v_part from public.stock_parts where id = p_part_id for update;
  if not found then raise exception 'Part not found' using errcode = 'PT404'; end if;
  v_have := public._stock_bucket_qty(p_part_id, p_from_status, v_from_loc);
  if v_have = 0 then raise exception 'Nothing in that bucket' using errcode = 'PT404'; end if;
  if p_quantity is null or p_quantity <= 0 or p_quantity > v_have then
    raise exception 'Quantity must be between 1 and %', v_have using errcode = '22023';
  end if;
  v_to_status := coalesce(p_to_status, p_from_status);
  if p_to_type is null then v_to_type := v_part.type_id; else v_to_type := public._stock_type_id(p_to_type); end if;
  if v_to_type is not distinct from v_part.type_id and v_to_status = p_from_status and v_to_loc is not distinct from v_from_loc then
    raise exception 'Nothing to move: pick another status, place or type' using errcode = '22023';
  end if;
  v_to_part := public._stock_find_part(v_part.name, v_to_type, true);

  for r in select * from public._stock_consume(p_part_id, p_from_status, v_from_loc, p_quantity) loop
    select * into v_put from public._stock_put_lot(v_to_part, v_to_status, v_to_loc, r.taken, r.batch_id);
    v_merged := v_merged or v_put.merged;
  end loop;
  perform public._stock_log('moved', v_to_part, v_part.name, p_quantity, p_from_status, v_to_status, v_from_loc, v_to_loc,
    null, jsonb_build_object(
      'from_part_id', p_part_id,
      'from_type', (select name from public.stock_types where id = v_part.type_id),
      'to_type', (select name from public.stock_types where id = v_to_type),
      'merged', v_merged));
  return jsonb_build_object('part_id', p_part_id, 'to_part_id', v_to_part);
end $$;

-- Renames and/or retypes a part (blank type = untyped). If another part already has that name and type, all lots
-- merge into it and this part is deleted. Returns { part_id, merged } (part_id is the surviving part).
create function public.stock_update_part(p_part_id bigint, p_name text, p_type text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_part public.stock_parts;
  v_name text := btrim(coalesce(p_name, ''));
  v_type bigint;
  v_other bigint;
begin
  perform public._stock_guard();
  select * into v_part from public.stock_parts where id = p_part_id for update;
  if not found then raise exception 'Part not found' using errcode = 'PT404'; end if;
  if v_name = '' then raise exception 'Name is required' using errcode = '22023'; end if;
  v_type := public._stock_type_id(p_type);
  select id into v_other from public.stock_parts
    where lower(name) = lower(v_name) and type_id is not distinct from v_type and id <> p_part_id;
  if v_other is not null then
    perform public._stock_merge_part(p_part_id, v_other, 'edit');
    return jsonb_build_object('part_id', v_other, 'merged', true);
  end if;
  if v_name <> v_part.name or v_type is distinct from v_part.type_id then
    update public.stock_parts set name = v_name, type_id = v_type where id = p_part_id;
    perform public._stock_log('edited', p_part_id, v_name, null, null, null, null, null, null, jsonb_build_object(
      'before', jsonb_build_object('name', v_part.name, 'type', (select name from public.stock_types where id = v_part.type_id)),
      'after', jsonb_build_object('name', v_name, 'type', (select name from public.stock_types where id = v_type))));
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
  select coalesce(jsonb_agg(jsonb_build_object('status', status, 'location', location, 'quantity', quantity)), '[]'::jsonb),
         coalesce(sum(quantity), 0)
    into v_lots, v_pieces from public.stock_lots where part_id = p_part_id;
  perform public._stock_log('deleted', p_part_id, v_part.name, v_pieces, null, null, null, null, null,
    jsonb_build_object('type', (select name from public.stock_types where id = v_part.type_id), 'lots', v_lots));
  delete from public.stock_parts where id = p_part_id;
  return jsonb_build_object('part_id', p_part_id, 'pieces', v_pieces);
end $$;

create function public.stock_create_type(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_id bigint;
begin
  perform public._stock_guard();
  if v_name = '' then raise exception 'Name is required' using errcode = '22023'; end if;
  if exists (select 1 from public.stock_types where lower(name) = lower(v_name)) then
    raise exception 'Type "%" already exists', v_name using errcode = 'PT409';
  end if;
  insert into public.stock_types (name) values (v_name) returning id into v_id;
  perform public._stock_log('type_created', null, null, null, null, null, null, null, null, jsonb_build_object('name', v_name));
  return jsonb_build_object('type_id', v_id, 'name', v_name);
end $$;

-- Deletes a type; its parts become untyped. A part that then collides with an untyped part of the same name merges
-- into it. Returns { type_id, untyped, merged }.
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

-- CSV import. p_rows: [{ name, quantity, tag?, status? }] parsed by the client (header = CSV row 1, so the first data
-- row is row 2). A missing tag is Misc, an unknown tag is created, status is normalised (case, spaces and dashes) and
-- defaults to available. All rows are checked before anything is written; errors read `Row N: …`. Pieces of the same
-- part and status inside one import merge. Returns { batch_id, imported }.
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
  v_exists boolean;
  v_total int := 0;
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
    v_type := public._stock_type_id(v_tag, true);
    v_part := public._stock_find_part(v_name, v_type, false);
    if v_part is null then
      v_part := public._stock_find_part(v_name, v_type, true);
      v_created_parts := v_created_parts || v_part;
    end if;
    if v_qty > 0 then
      perform public._stock_put_lot(v_part, v_status, null, v_qty, v_batch);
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
    perform public._stock_put_lot(r.part_id, p_status, r.location, r.quantity, r.batch_id);
    v_lots := v_lots + 1;
    v_pieces := v_pieces + r.quantity;
  end loop;
  perform public._stock_log('batch_status', null, null, v_pieces, null, p_status, null, null, p_batch_id,
    jsonb_build_object('label', v_label, 'lots', v_lots, 'from', to_jsonb(v_from)));
  return jsonb_build_object('batch_id', p_batch_id, 'status', p_status, 'updated', v_lots);
end $$;

-- Deletes a shipment's lots and the shipment, plus the parts that import created and that are now empty.
-- Returns { batch_id, lots, pieces, parts }.
create function public.stock_batch_delete(p_batch_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_label text;
  v_lots int;
  v_pieces int;
  v_created bigint[];
  v_parts int;
begin
  perform public._stock_guard();
  select label into v_label from public.stock_batches where id = p_batch_id for update;
  if not found then raise exception 'Shipment not found' using errcode = 'PT404'; end if;
  select coalesce(array_agg(x::bigint), '{}') into v_created
    from public.stock_events e, jsonb_array_elements_text(e.detail -> 'created_parts') x
    where e.verb = 'imported' and e.batch_id = p_batch_id;
  select count(*), coalesce(sum(quantity), 0) into v_lots, v_pieces from public.stock_lots where batch_id = p_batch_id;
  delete from public.stock_lots where batch_id = p_batch_id;
  delete from public.stock_parts p where p.id = any (v_created)
    and not exists (select 1 from public.stock_lots l where l.part_id = p.id);
  get diagnostics v_parts = row_count;
  delete from public.stock_batches where id = p_batch_id;
  perform public._stock_log('batch_deleted', null, null, v_pieces, null, null, null, null, p_batch_id,
    jsonb_build_object('label', v_label, 'lots', v_lots, 'parts_deleted', v_parts));
  return jsonb_build_object('batch_id', p_batch_id, 'lots', v_lots, 'pieces', v_pieces, 'parts', v_parts);
end $$;

-- The shipments list, newest first (mirrors the old /api/import/batches).
create function public.stock_shipments() returns table (
  id uuid, label text, created_at timestamptz, created_by_email text, item_count int,
  total_pieces bigint, first_part text, statuses public.stock_status[])
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._stock_guard();
  return query
    select b.id, b.label, b.created_at, m.email, b.item_count, x.pieces, x.first_part, x.statuses
    from public.stock_batches b
    left join public.members m on m.user_id = b.created_by
    left join lateral (
      select coalesce(sum(l.quantity), 0)::bigint as pieces, min(p.name) as first_part,
             coalesce(array_agg(distinct l.status), '{}'::public.stock_status[]) as statuses
      from public.stock_lots l join public.stock_parts p on p.id = l.part_id
      where l.batch_id = b.id) x on true
    order by b.created_at desc;
end $$;

-- The list the UI shows: one row per part with its buckets summed across shipments, and the total. security_invoker,
-- so the stock select policies apply to the caller.
create view public.stock_buckets with (security_invoker = true) as
select p.id, p.name, p.type_id, t.name as type_name,
  greatest(p.updated_at, (select max(l.updated_at) from public.stock_lots l where l.part_id = p.id)) as updated_at,
  coalesce((
    select jsonb_agg(jsonb_build_object('status', b.status, 'location', b.location, 'quantity', b.qty)
                     order by b.status, b.location nulls first)
    from (select l.status, l.location, sum(l.quantity)::int as qty
          from public.stock_lots l where l.part_id = p.id group by l.status, l.location) b
  ), '[]'::jsonb) as buckets,
  coalesce((select sum(l.quantity) from public.stock_lots l where l.part_id = p.id), 0)::int as total
from public.stock_parts p left join public.stock_types t on t.id = p.type_id;

-- ───────────────────────── privileges ─────────────────────────

revoke all on public.stock_types, public.stock_parts, public.stock_batches, public.stock_lots, public.stock_events, public.stock_buckets
  from anon, authenticated;
grant select on public.stock_types, public.stock_parts, public.stock_batches, public.stock_lots, public.stock_events,
  public.stock_buckets to authenticated;

revoke execute on function
  public.stock_events_fill_actor(), public.stock_events_immutable(),
  public._stock_guard(), public._stock_loc(text), public._stock_type_id(text, boolean),
  public._stock_find_part(text, bigint, boolean),
  public._stock_put_lot(bigint, public.stock_status, text, int, uuid),
  public._stock_log(text, bigint, text, int, public.stock_status, public.stock_status, text, text, uuid, jsonb),
  public._stock_merge_part(bigint, bigint, text),
  public._stock_bucket_qty(bigint, public.stock_status, text),
  public._stock_consume(bigint, public.stock_status, text, int),
  public.stock_add(text, text, int, public.stock_status, text),
  public.stock_set_buckets(bigint, jsonb),
  public.stock_move(bigint, public.stock_status, text, int, public.stock_status, text, text),
  public.stock_update_part(bigint, text, text),
  public.stock_delete_part(bigint),
  public.stock_create_type(text), public.stock_delete_type(bigint),
  public.stock_import(text, jsonb),
  public.stock_batch_set_status(uuid, public.stock_status), public.stock_batch_delete(uuid),
  public.stock_shipments()
  from public, anon, authenticated;

grant execute on function
  public.stock_add(text, text, int, public.stock_status, text),
  public.stock_set_buckets(bigint, jsonb),
  public.stock_move(bigint, public.stock_status, text, int, public.stock_status, text, text),
  public.stock_update_part(bigint, text, text),
  public.stock_delete_part(bigint),
  public.stock_create_type(text), public.stock_delete_type(bigint),
  public.stock_import(text, jsonb),
  public.stock_batch_set_status(uuid, public.stock_status), public.stock_batch_delete(uuid),
  public.stock_shipments()
  to authenticated, service_role;

-- ───────────────────────── row level security ─────────────────────────
-- Read-only for clients; the functions above are the only writers.

alter table public.stock_types enable row level security;
alter table public.stock_parts enable row level security;
alter table public.stock_batches enable row level security;
alter table public.stock_lots enable row level security;
alter table public.stock_events enable row level security;

create policy stock_types_select on public.stock_types for select to authenticated using (public.has_permission('stock'));
create policy stock_parts_select on public.stock_parts for select to authenticated using (public.has_permission('stock'));
create policy stock_batches_select on public.stock_batches for select to authenticated using (public.has_permission('stock'));
create policy stock_lots_select on public.stock_lots for select to authenticated using (public.has_permission('stock'));
create policy stock_events_select on public.stock_events for select to authenticated using (public.has_permission('stock'));

-- ───────────────────────── realtime ─────────────────────────

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.stock_types, public.stock_parts, public.stock_batches, public.stock_lots, public.stock_events;
  end if;
end $$;
