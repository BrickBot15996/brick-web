-- Permissions that every member holds by default (today: `stock`). Still ordinary permissions: an admin revokes one
-- in the CMS Permissions page and RLS keeps checking user_permissions. `default_on` only decides who gets it for free:
-- new members through the trigger below, and (once, here) everyone who already exists.

alter table public.permissions add column default_on boolean not null default false;
update public.permissions set default_on = true where id = 'stock';

-- Existing members, deactivated ones included (they cannot sign in anyway). granted_by stays null: nobody granted it.
insert into public.user_permissions (user_id, permission)
select m.user_id, p.id from public.members m cross join public.permissions p
where p.default_on
on conflict do nothing;

create function public.grant_default_permissions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.user_permissions (user_id, permission)
  select new.user_id, p.id from public.permissions p where p.default_on
  on conflict do nothing;
  return new;
end $$;

create trigger trg_default_permissions after insert on public.members
  for each row execute function public.grant_default_permissions();

revoke execute on function public.grant_default_permissions() from public, anon, authenticated;
-- The `permissions` table is already readable by `authenticated` (select, whole table); the new column needs no grant.
