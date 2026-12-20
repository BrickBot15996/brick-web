-- Moderation of the donor's public name. A donor can type anything into Stripe's public-name field, so an editor with
-- cms.website may blank it. That is the only write the CMS gets on donations: one column, and only to null.

grant update (donor_name) on public.donations to authenticated;

create policy donations_hide_name on public.donations for update to authenticated
  using (public.has_permission('cms.website'))
  with check (public.has_permission('cms.website') and donor_name is null);

-- Audited on UPDATE only: the webhook's inserts (one per payment, with names) would flood the log.
create trigger trg_audit after update on public.donations
  for each row execute function public.audit_row();
