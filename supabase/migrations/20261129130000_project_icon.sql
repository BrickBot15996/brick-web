-- An optional second image per project: the icon shown in the website's Projects menu.
-- The logo stays everywhere else. Null means the menu falls back to the logo.
alter table public.projects add column icon text;
