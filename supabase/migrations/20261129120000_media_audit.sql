-- Media library in the audit log (docs/backend.md §5, §6).
-- Uploads insert as the signed-in member, so auth.uid() names them. Deletes run in the `media` Edge Function
-- with the service role, so they go through media_delete(), which records the calling member as the actor
-- (same pattern as admin_set_member).

create trigger trg_audit after insert or update or delete on public.media
  for each row execute function public.audit_row();

create function public.media_delete(p_key text, p_actor uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_found boolean;
begin
  perform set_config('app.actor_id', coalesce(p_actor::text, ''), true);
  delete from public.media where key = p_key;
  v_found := found;
  perform set_config('app.actor_id', '', true);
  return v_found;
end $$;

revoke execute on function public.media_delete(text, uuid) from public, anon, authenticated;
grant execute on function public.media_delete(text, uuid) to service_role;
