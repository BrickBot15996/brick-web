-- Rename a stock type (docs/backend.md "Stock"). Same guard, errors and history as the other stock_* writers.

alter table public.stock_events drop constraint stock_events_verb_check;
alter table public.stock_events add constraint stock_events_verb_check check (verb in ('added', 'merged', 'adjusted',
  'moved', 'edited', 'deleted', 'imported', 'batch_status', 'batch_deleted', 'type_created', 'type_renamed', 'type_deleted'));

-- A change of letter case only is a rename of the same type; a name another type has is PT409. Returns { type_id, name }.
create function public.stock_rename_type(p_type_id bigint, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_old text;
begin
  perform public._stock_guard();
  if v_name = '' then raise exception 'Name is required' using errcode = '22023'; end if;
  select name into v_old from public.stock_types where id = p_type_id for update;
  if not found then raise exception 'Type not found' using errcode = 'PT404'; end if;
  if exists (select 1 from public.stock_types where lower(name) = lower(v_name) and id <> p_type_id) then
    raise exception 'Type "%" already exists', v_name using errcode = 'PT409';
  end if;
  if v_old <> v_name then
    update public.stock_types set name = v_name where id = p_type_id;
    perform public._stock_log('type_renamed', null, null, null, null, null, null, null, null,
      jsonb_build_object('from', v_old, 'name', v_name));
  end if;
  return jsonb_build_object('type_id', p_type_id, 'name', v_name);
end $$;

revoke all on function public.stock_rename_type(bigint, text) from public, anon, authenticated;
grant execute on function public.stock_rename_type(bigint, text) to authenticated, service_role;
