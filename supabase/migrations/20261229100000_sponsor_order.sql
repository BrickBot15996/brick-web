-- The order the website shows sponsors in: bigger packages first, then by name. Only the order is public:
-- sponsors.tier_id stays ungranted (20261130100000_public_read.sql). Security definer for that reason.
create function public.sponsor_order() returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(s.id order by t.amount desc, t.sort desc, s.name collate "ro-x-icu", s.id), '{}')
  from public.sponsors s join public.sponsor_tiers t on t.id = s.tier_id;
$$;
revoke all on function public.sponsor_order() from public;
grant execute on function public.sponsor_order() to anon, authenticated, service_role;
