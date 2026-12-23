-- The photo across the top of the website's donation pop-up (CDN key), changed in the CMS under Site settings.
-- The default is the photo the pop-up was designed with, so the pop-up always has one.
alter table public.site_settings add column donate_photo text not null default 'gallery/worlds-alliance.webp';
grant select (donate_photo) on public.site_settings to anon;
