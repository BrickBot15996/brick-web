-- The mark in the histories says which assistant made the change (docs/backend.md "AI assistants"): via_ai holds 'Claude',
-- 'ChatGPT', 'Gemini' or 'Grok', 'AI' for one we can't tell, and null for a person. Same column name and still "truthy", so the
-- apps deployed before this keep showing their mark.

-- Hosted assistants are told by the address they sign in through (the approval page only allows the real ones, see
-- apps/auth/src/lib/assistants.ts: keep the two lists together). Apps on the member's computer all use a local address, so for those
-- the name they registered with decides, without the "(server name)" some add.
create function public.ai_name() returns text
language sql stable security definer set search_path = '' as $$
  select case when public.is_ai() then coalesce((
    select case
      when c.redirect_uris ~ 'https://claude\.(ai|com)/' then 'Claude'
      when c.redirect_uris ~ 'https://chatgpt\.com/' then 'ChatGPT'
      when c.redirect_uris ~ 'https://oauth-redirect\.googleusercontent\.com/[ar]/user_bound_custom-mcp-' then 'Gemini'
      when c.redirect_uris ~ 'https://grok\.com/' then 'Grok'
      when n.name ~* '\mclaude' then 'Claude'
      when n.name ~* '\m(codex|chatgpt|openai)' then 'ChatGPT'
      when n.name ~* '\m(gemini|antigravity)' then 'Gemini'
      when n.name ~* '\mgrok' then 'Grok'
    end
    from auth.oauth_clients c, lateral (select regexp_replace(c.client_name, '\(.*$', '') as name) n
    where c.id::text = auth.jwt() ->> 'client_id'
  ), 'AI') end;
$$;
revoke execute on function public.ai_name() from public, anon, authenticated;

alter table public.audit_log alter column via_ai drop default, alter column via_ai drop not null,
  alter column via_ai type text using case when via_ai then 'AI' end;
alter table public.activity alter column via_ai drop default, alter column via_ai drop not null,
  alter column via_ai type text using case when via_ai then 'AI' end;
alter table public.stock_events alter column via_ai drop default, alter column via_ai drop not null,
  alter column via_ai type text using case when via_ai then 'AI' end;

create or replace function public.mark_via_ai() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.via_ai := public.ai_name();
  return new;
end $$;
