-- Blog posts get an optional editor-chosen date, so past activities can be posted with their real date.
-- The date shown and sorted on the website is post_date when set, else published_at (publish_at for a due scheduled post).
-- Audit triggers are row-wide, so the new column is recorded without changes. Public read stays column-level (anon).
alter table public.blog_posts add column if not exists post_date date;
grant select (post_date) on public.blog_posts to anon;
