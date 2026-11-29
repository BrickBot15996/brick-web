-- The Nație prin Educație logo bar in the website footer (a CDN key; null hides the bar). Changes every season.
alter table public.site_settings add column natie_bar text;

grant select (natie_bar) on public.site_settings to anon;

-- Keep today's footer: existing databases point at the hand-uploaded bar.
update public.site_settings set natie_bar = 'external/natie-prin-educatie.svg' where natie_bar is null;
