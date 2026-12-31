-- Public read for the static sites (20261130100000_public_read.sql): exercised as `anon`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(46);

-- Fixtures (as postgres).
insert into public.seasons (id, game, years) values ('pr-test', 'Test Game', '2090–91');
insert into public.sponsor_tiers (id, name, amount) values ('pr-tier', '{"en":"T","ro":"T"}', 100);
insert into public.sponsors (id, name, season_id, tier_id) values ('pr-sponsor', 'Sponsor', 'pr-test', 'pr-tier');
insert into public.link_cards (title, url) values ('pr card', 'https://brickbot.ro');
insert into auth.users (id, email, aud, role) values ('00000000-0000-0000-0000-0000000000d1', 'pr@example.test', 'authenticated', 'authenticated');
insert into public.media (key, kind, width, height, widths, uploaded_by)
  values ('seasons/pr-test/team-photo.k3f9a2', 'image', 100, 50, '{480}', '00000000-0000-0000-0000-0000000000d1');
insert into public.blog_posts (slug, title, excerpt, status, publish_at, published_at) values
  ('pr-draft', '{"en":"d","ro":"d"}', '{"en":"d","ro":"d"}', 'draft', null, null),
  ('pr-live', '{"en":"l","ro":"l"}', '{"en":"l","ro":"l"}', 'published', null, now()),
  ('pr-due', '{"en":"s","ro":"s"}', '{"en":"s","ro":"s"}', 'scheduled', now() - interval '1 hour', null),
  ('pr-future', '{"en":"f","ro":"f"}', '{"en":"f","ro":"f"}', 'scheduled', now() + interval '1 day', null);

set local role anon;

-- Granted columns read fine.
select lives_ok($$select id, game, years, start_year, current, game_logo from public.seasons$$, 'seasons readable');
select is((select count(*) from public.seasons where id = 'pr-test')::int, 1, 'seasons rows visible');
select lives_ok($$select id, name, logo, website, season_id from public.sponsors$$, 'sponsors readable without tier');
select is((select count(*) from public.sponsors where id = 'pr-sponsor')::int, 1, 'sponsor row visible');
select lives_ok($$select id, title, url, display_url, image, image_position, note, starts_on, ends_on, sort from public.link_cards$$, 'link_cards readable');
select is((select count(*) from public.link_cards where title = 'pr card')::int, 1, 'link card visible');
select lives_ok($$select slug, url from public.short_urls$$, 'short_urls readable');
select lives_ok($$select network, url, sort from public.social_links$$, 'social_links readable');
select lives_ok($$select id, email, address, iban from public.site_settings$$, 'site_settings readable');
select lives_ok($$select natie_bar from public.site_settings$$, 'site_settings.natie_bar readable');
select lives_ok($$select id, mission, "values" from public.team_page$$, 'team_page readable');
select lives_ok($$select id, tagline, media from public.home_hero$$, 'home_hero readable');
select lives_ok($$select id, name, amount, benefits from public.sponsor_tiers$$, 'tiers readable');
select lives_ok($$select key, kind, width, height, widths, poster from public.media$$, 'media srcset columns readable');
select is((select count(*) from public.media where key = 'seasons/pr-test/team-photo.k3f9a2')::int, 1, 'media row visible');
select lives_ok($$select id, slug, title, body, cover, topics, projects, season_id, status, publish_at, published_at, seo, updated_at from public.blog_posts$$, 'blog_posts readable');

select lives_ok($$select id, title, photo, featured, articles from public.press_stories$$, 'press_stories readable');

-- Internal columns are denied (42501).
select throws_ok($$select created_by from public.seasons$$, '42501', null, 'seasons.created_by denied');
select throws_ok($$select updated_by from public.blog_posts$$, '42501', null, 'blog_posts.updated_by denied');
select throws_ok($$select created_at from public.blog_posts$$, '42501', null, 'blog_posts.created_at denied');
select throws_ok($$select tier_id from public.sponsors$$, '42501', null, 'sponsors.tier_id denied');
select throws_ok($$select * from public.sponsors$$, '42501', null, 'select * on sponsors denied');
select throws_ok($$select uploaded_by from public.media$$, '42501', null, 'media.uploaded_by denied');
select throws_ok($$select updated_by from public.link_cards$$, '42501', null, 'link_cards.updated_by denied');
select throws_ok($$select updated_by from public.press_stories$$, '42501', null, 'press_stories.updated_by denied');
select throws_ok($$select label from public.home_hero$$, '42501', null, 'single-row label denied');

-- Blog visibility.
select is((select count(*) from public.blog_posts where slug = 'pr-draft')::int, 0, 'draft invisible');
select is((select count(*) from public.blog_posts where slug = 'pr-live')::int, 1, 'published visible');
select is((select count(*) from public.blog_posts where slug = 'pr-due')::int, 1, 'scheduled in the past visible');
select is((select count(*) from public.blog_posts where slug = 'pr-future')::int, 0, 'scheduled in the future invisible');

-- Everything else stays closed.
select throws_ok($$select * from public.members$$, '42501', null, 'members denied');
select throws_ok($$select * from public.audit_log$$, '42501', null, 'audit_log denied');
select throws_ok($$select * from public.activity$$, '42501', null, 'activity denied');
select throws_ok($$select * from public.user_permissions$$, '42501', null, 'user_permissions denied');
select throws_ok($$select * from public.publish_runs$$, '42501', null, 'publish_runs denied');
select throws_ok($$select * from public.season_summaries$$, '42501', null, 'season_summaries view denied');

select lives_ok($$select iban_ron from public.site_settings$$, 'site_settings.iban_ron readable');
select lives_ok($$select donate_photo from public.site_settings$$, 'site_settings.donate_photo readable');
select lives_ok($$select eur_ron, rate_date, fetched_at from public.fx_rates$$, 'fx_rates readable');
select throws_ok($$update public.fx_rates set eur_ron = 1$$, '42501', null, 'anon cannot change the rate');

-- No writes.
select throws_ok($$insert into public.seasons (id, game, years) values ('pr-x', 'x', '2091–92')$$, '42501', null, 'anon cannot insert');
select throws_ok($$update public.seasons set game = 'x'$$, '42501', null, 'anon cannot update');
select throws_ok($$delete from public.link_cards$$, '42501', null, 'anon cannot delete');
select throws_ok($$insert into public.media (key, kind) values ('seasons/pr-test/x.k3f9a2', 'image')$$, '42501', null, 'anon cannot insert media');

-- Exactly the content tables have anon grants (catch accidental extras).
reset role;
select is((select string_agg(distinct table_name, ',' order by table_name) from information_schema.column_privileges
  where grantee = 'anon' and table_schema = 'public' and privilege_type <> 'SELECT'), null, 'anon has only SELECT privileges');
select is((select count(distinct table_name)::int from information_schema.column_privileges
  where grantee = 'anon' and table_schema = 'public'), 31, 'anon touches exactly the 31 site tables');

select * from finish();
rollback;
