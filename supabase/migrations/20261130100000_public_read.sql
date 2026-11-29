-- Public read access for the static sites (apps/website, apps/links): at build time they query Supabase with the
-- anon key, so `anon` gets SELECT on the site content and nothing else (docs/backend.md §4).
--
-- Rules for what is granted:
--   * Column-level grants only. Never created_by / updated_by (member uuids), never the generated `label` of the
--     single-row tables (audit readability only), never created_at / updated_at unless a site needs them.
--   * sponsors.tier_id is internal (CLAUDE.md §3.8: tiers are stored, never shown) and is not granted.
--   * blog_posts: only live rows (published, or scheduled and past its time); drafts and future posts are invisible.
--   * media: what a site needs to build a srcset; not who uploaded it, nor the size / folder.
-- The authenticated grants and policies of core.sql / content.sql are untouched (policies below are `to anon` only).

-- Seasons: everything but audit columns (start_year is generated, useful for sorting).
grant select (id, game, years, start_year, ftc, current, game_logo, team_photo, robot, onshape, portfolio_pdf, portfolio_cover)
  on public.seasons to anon;
grant select (season_id, code, rank, result, note) on public.season_event_overrides to anon;
grant select (id, season_id, name, date, place, place_url, result) on public.season_events to anon;
grant select (id, season_id, name, event, event_code, extra_id, type) on public.awards to anon;

grant select (id, slug, name, summary, logo, icon, external, stats, body, facts, photos, partners, sort)
  on public.projects to anon;
grant select (id, slug, name, sort) on public.blog_topics to anon;
-- updated_at is granted on posts only: the sitemap's lastmod.
grant select (id, slug, title, excerpt, body, cover, topics, projects, season_id, status, publish_at, published_at, seo, updated_at)
  on public.blog_posts to anon;

grant select (id, occurred_on, title, text, image) on public.timeline_milestones to anon;
grant select (id, mission, drive, "values", students_do, team_photo) on public.team_page to anon;
grant select (id, value, suffix, label, sort) on public.impact_numbers to anon;
grant select (id, requirements) on public.join_page to anon;
grant select (id, name, description, photos, sort) on public.departments to anon;
grant select (id, kind, key, youtube_id, width, height, season_id, date, featured, alt, caption) on public.gallery_items to anon;

grant select (id, name, amount, benefits, sort) on public.sponsor_tiers to anon;
grant select (id, text, sort) on public.sponsor_benefits to anon;
grant select (id, name, logo, website, season_id) on public.sponsors to anon;     -- no tier_id
grant select (id, contract, contract_text) on public.support_docs to anon;
grant select (season_id, file) on public.sponsor_decks to anon;
grant select (season_id, remaining) on public.season_budgets to anon;
grant select (id, season_id, name, amount, sort) on public.budget_lines to anon;

grant select (id, tagline, intro, media_type, media, poster) on public.home_hero to anon;
grant select (id, question, answer, sort) on public.faq_items to anon;
grant select (id, starts_on, ends_on, text, link) on public.form230_callout to anon;
grant select (id, marks, photos, short_description, long_description, contact_email) on public.press_kit to anon;
grant select (id, email, address, maps_embed, maps_link, association_name, cif, bank, branch, iban) on public.site_settings to anon;
grant select (network, url, sort) on public.social_links to anon;

grant select (id, title, display_url, url, icon, highlighted, starts_on, ends_on, sort, image, image_position, note)
  on public.link_cards to anon;
grant select (slug, url) on public.short_urls to anon;

grant select (key, kind, width, height, widths, poster) on public.media to anon;

-- The season_summaries view (security_invoker) stays authenticated-only: the sites read `seasons` directly.

-- Policies: anon sees every row of the content tables, except unpublished posts.
do $$
declare
  t text;
begin
  foreach t in array array[
    'seasons', 'season_event_overrides', 'season_events', 'awards', 'projects', 'blog_topics',
    'timeline_milestones', 'team_page', 'impact_numbers', 'join_page', 'departments', 'gallery_items',
    'sponsor_tiers', 'sponsor_benefits', 'sponsors', 'support_docs', 'sponsor_decks', 'season_budgets', 'budget_lines',
    'home_hero', 'faq_items', 'form230_callout', 'press_kit', 'site_settings', 'social_links',
    'link_cards', 'short_urls', 'media'] loop
    execute format('create policy %I on public.%I for select to anon using (true)', t || '_public', t);
  end loop;
end $$;

create policy blog_posts_public on public.blog_posts for select to anon
  using (status = 'published' or (status = 'scheduled' and publish_at <= now()));
