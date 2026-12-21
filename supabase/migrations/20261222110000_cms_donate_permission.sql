-- cms.donate: its own permission for the donation site (donate.brickbot.ro), separate from cms.website the way cms.links is.
insert into public.permissions (id, label, description, sort) values
  ('cms.donate', 'Donation site', 'Edit the donation catalogue and moderate donations in the CMS.', 25);

-- Nobody loses access: everyone who edits the website today gets the donation site too (the audit trigger logs each grant).
insert into public.user_permissions (user_id, permission)
select user_id, 'cms.donate' from public.user_permissions where permission = 'cms.website'
on conflict do nothing;

-- Any CMS module counts: media library, publish status, shared pickers and reorder_socials all read through this.
create or replace function public.has_any_cms() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_permission('cms.website') or public.has_permission('cms.links') or public.has_permission('cms.donate');
$$;

-- Donation catalogue and donations move from cms.website to cms.donate.
drop policy funding_categories_website on public.funding_categories;
drop policy funding_items_website on public.funding_items;
create policy funding_categories_donate on public.funding_categories for all to authenticated
  using (public.has_permission('cms.donate')) with check (public.has_permission('cms.donate'));
create policy funding_items_donate on public.funding_items for all to authenticated
  using (public.has_permission('cms.donate')) with check (public.has_permission('cms.donate'));

drop policy donations_select on public.donations;
create policy donations_select on public.donations for select to authenticated
  using (public.has_permission('cms.donate'));

drop policy donations_hide_name on public.donations;
create policy donations_hide_name on public.donations for update to authenticated
  using (public.has_permission('cms.donate'))
  with check (public.has_permission('cms.donate') and donor_name is null);
