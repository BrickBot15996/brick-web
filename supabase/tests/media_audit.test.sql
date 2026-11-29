-- Media library in the audit log: uploads under the uploader, deletes (via media_delete) under the calling member.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e1', 'uploader@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e2', 'remover@example.test',  'authenticated', 'authenticated');

-- an upload as the signed-in member
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000000e1", "role": "authenticated"}';
insert into public.media (key, kind, widths, uploaded_by) values ('gallery/general/a.abc123', 'image', '{480,960}', '00000000-0000-0000-0000-0000000000e1');
reset request.jwt.claims;

select is((select actor_email from public.audit_log where table_name = 'media' and action = 'insert' order by id desc limit 1),
  'uploader@example.test', 'upload: uploader recorded');
select is((select item from public.audit_log where table_name = 'media' and action = 'insert' order by id desc limit 1),
  'gallery/general/a.abc123', 'upload: item is the file key');

-- a delete through the Edge Function's rpc, as the service role
select ok(public.media_delete('gallery/general/a.abc123', '00000000-0000-0000-0000-0000000000e2'), 'delete: returns true when the row existed');
select is((select count(*) from public.media where key = 'gallery/general/a.abc123')::int, 0, 'delete: row gone');
select is((select actor_email from public.audit_log where table_name = 'media' and action = 'delete' order by id desc limit 1),
  'remover@example.test', 'delete: calling member recorded');
select ok(not public.media_delete('gallery/general/missing.abc123', '00000000-0000-0000-0000-0000000000e2'), 'delete: false when nothing matched');

select ok(not has_function_privilege('authenticated', 'public.media_delete(text, uuid)', 'execute')
  and has_function_privilege('service_role', 'public.media_delete(text, uuid)', 'execute'), 'execute: service_role only');

select * from finish();
rollback;
