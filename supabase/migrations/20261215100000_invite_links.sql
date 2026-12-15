-- Invite links that last until they are opened once (owner, 2026-12-15). Supabase Auth's own invite links expire after
-- at most 24 hours, so admin-users sends its own link and the public `invite-link` function swaps it, once, for a
-- fresh Auth invite token that the auth app verifies straight away (docs/backend.md "Invites").
-- Only the SHA-256 hash of each link's token is stored. Service role only: RLS on, no policies.
create table public.invite_links (
  token_hash text primary key,
  user_id uuid not null references public.members (user_id) on delete cascade,
  created_at timestamptz not null default now()
);
create index invite_links_user_idx on public.invite_links (user_id);
alter table public.invite_links enable row level security;
revoke all on public.invite_links from anon, authenticated;

-- Accepting an invite confirms the email, but Auth does not always set last_sign_in_at, so a member who joined could
-- stay "invited" in the CMS. A confirmed email now counts as the first sign-in.
create or replace function public.handle_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null then return new; end if;
  insert into public.members (user_id, email, invited_at, last_sign_in_at)
  values (new.id, new.email, coalesce(new.invited_at, new.created_at, now()), coalesce(new.last_sign_in_at, new.email_confirmed_at))
  on conflict (user_id) do update set last_sign_in_at = excluded.last_sign_in_at;
  return new;
end $$;

drop trigger on_auth_user_change on auth.users;
create trigger on_auth_user_change
  after insert or update of email, last_sign_in_at, email_confirmed_at on auth.users
  for each row execute function public.handle_auth_user();

-- Members who already accepted but are still shown as invited.
update public.members m
   set last_sign_in_at = coalesce(u.last_sign_in_at, u.email_confirmed_at)
  from auth.users u
 where u.id = m.user_id and m.last_sign_in_at is null and coalesce(u.last_sign_in_at, u.email_confirmed_at) is not null;
