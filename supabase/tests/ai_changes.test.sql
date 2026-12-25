-- AI assistants: who may connect, what they may do, and that every history row says so.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'ai-member@example.test', 'authenticated', 'authenticated');
insert into auth.sessions (id, user_id, created_at) values
  ('10000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', now()),
  ('10000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', now()),
  ('10000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a1', now()),
  ('10000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000a1', now() - interval '1 hour');
insert into public.verified_sessions (session_id, user_id, method) values
  ('10000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'code');
select public.set_permissions('00000000-0000-0000-0000-0000000000a1', array['cms.links', 'stock', 'admin'], null);

insert into auth.oauth_clients (id, registration_type, redirect_uris, grant_types, client_name, token_endpoint_auth_method) values
  ('20000000-0000-0000-0000-000000000001', 'dynamic', 'http://localhost:5000/callback', 'authorization_code', 'Claude Code (brickbot)', 'none');

create function public.t_ai_act(p_session text, p_ai boolean) returns void language sql as $$
  select set_config('request.jwt.claims', (jsonb_build_object('sub', '00000000-0000-0000-0000-0000000000a1', 'role', 'authenticated',
    'session_id', '10000000-0000-0000-0000-0000000000' || p_session)
    || case when p_ai then '{"client_id":"20000000-0000-0000-0000-000000000001"}'::jsonb else '{}'::jsonb end)::text, true);
$$;
set local role authenticated;

-- Connecting
select public.t_ai_act('a2', true);
select is(public.ai_session() ->> 'verified', 'false', 'without an approval the session stays unverified');
select is((select count(*) from public.short_urls)::int, 0, 'and reads nothing');
select throws_ok('select public.approve_ai()', '42501', 'not allowed', 'an assistant cannot approve itself');

select public.t_ai_act('a1', false);
select throws_ok('select public.ai_session()', '42501', 'not an AI connection', 'a browser session is refused by the MCP servers');
select lives_ok('select public.approve_ai()', 'a verified member approves');

select public.t_ai_act('a4', true);
select is(public.ai_session() ->> 'verified', 'false', 'a session from before the approval cannot use it');
select public.t_ai_act('a2', true);
select is(public.ai_session() ->> 'verified', 'true', 'the new session uses the approval');
select is(public.ai_session() ->> 'email', 'ai-member@example.test', 'and acts as the member');
select public.t_ai_act('a3', true);
select is(public.ai_session() ->> 'verified', 'false', 'an approval works once');

-- What it may do, and the marks
select public.t_ai_act('a2', true);
select ok(public.has_permission('cms.links') and not public.has_permission('admin'), 'keeps content permissions, never admin');
insert into public.short_urls (slug, url) values ('ai-test-link', 'https://example.test/');
insert into public.activity (action, target_label, module, href, via_ai) values ('added short link', '/ai-test-link', 'Short URLs', '/', null);
select public.stock_add('AI test part', null, 2);
select public.t_ai_act('a1', false);
update public.short_urls set url = 'https://example.test/2' where slug = 'ai-test-link';
insert into public.activity (action, target_label, module, href, via_ai) values ('edited short link', '/ai-test-link', 'Short URLs', '/', 'Grok');
select public.stock_add('AI test part', null, 1);
reset role;

select is((select array_agg(via_ai order by id) from public.audit_log where table_name = 'short_urls' and row_id = 'ai-test-link'),
  array['Claude', null], 'audit: the assistant''s insert is marked, the person''s update is not');
select is((select count(distinct actor_email) from public.audit_log where table_name = 'short_urls' and row_id = 'ai-test-link')::int, 1, 'audit: both name the member');
select is((select via_ai from public.activity where action = 'added short link' and target_label = '/ai-test-link'), 'Claude', 'activity: an assistant cannot unmark itself');
select is((select via_ai from public.activity where action = 'edited short link' and target_label = '/ai-test-link'), null, 'activity: a person''s row is not marked');
select is((select array_agg(via_ai order by id) from public.stock_events where part_name = 'AI test part'), array['Claude', null], 'stock history: marked per change');
select is((select array_agg(distinct actor_email) from public.stock_events where part_name = 'AI test part'), array['ai-member@example.test'], 'stock history: the member''s email stays');
select is((select max(via_ai) from public.audit_log where table_name = 'stock_parts' and item = 'AI test part'), 'Claude', 'audit: stock changes are marked too');

-- The name: by address for hosted assistants, whatever they call themselves; by name for apps on the member's computer
create function public.t_ai_name(p_name text, p_uris text) returns text language plpgsql as $$
begin
  update auth.oauth_clients set client_name = p_name, redirect_uris = p_uris where id = '20000000-0000-0000-0000-000000000001';
  return public.ai_name();
end $$;
select public.t_ai_act('a2', true);
select is(public.t_ai_name('Claude', 'https://claude.ai/api/mcp/auth_callback'), 'Claude', 'name: Claude');
select is(public.t_ai_name('ChatGPT', 'https://chatgpt.com/connector/oauth/abc'), 'ChatGPT', 'name: ChatGPT');
select is(public.t_ai_name('Google', 'https://oauth-redirect-sandbox.googleusercontent.com/r/user_bound_custom-mcp-1,https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-1'), 'Gemini', 'name: Gemini registers as Google');
select is(public.t_ai_name('Claude', 'https://grok.com/connectors-oauth-exchange-code/'), 'Grok', 'name: the address beats the name');
select is(public.t_ai_name('Codex', 'http://127.0.0.1/callback/x'), 'ChatGPT', 'name: Codex');
select is(public.t_ai_name('Gemini CLI MCP Client', 'http://localhost:7777/oauth/callback'), 'Gemini', 'name: Gemini CLI');
select is(public.t_ai_name('Cursor (claude-test)', 'http://localhost:1/cb'), 'AI', 'name: the server name in brackets does not count');
select is(public.t_ai_name(null, 'http://localhost:1/cb'), 'AI', 'name: unknown');
delete from auth.oauth_clients where id = '20000000-0000-0000-0000-000000000001';
select is(public.ai_name(), 'AI', 'name: a removed registration is still marked');
select public.t_ai_act('a1', false);
select is(public.ai_name(), null, 'name: a person has none');
select ok(not has_function_privilege('authenticated', 'public.ai_name()', 'execute'), 'name: not callable from outside');
select col_is_null('public', 'audit_log', 'via_ai', 'person rows may be empty');

select * from finish();
rollback;
