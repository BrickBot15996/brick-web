-- Projects that happen on a date (Focșani Tech Challenge) get an optional "next edition" day. The website shows it
-- under "At a glance" while it is in the future and describes it to search engines as an Event (schema.org).
-- Audit triggers are row-wide, so the new column is recorded without changes. Public read stays column-level (anon).
alter table public.projects add column if not exists next_edition date;
grant select (next_edition) on public.projects to anon;
