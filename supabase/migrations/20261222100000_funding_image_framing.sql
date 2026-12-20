-- Framing of a donation item's photo: a focus point (percent from the left/top, the CSS object-position) and whether
-- the card crops the photo to fill its frame ('cover') or shows the whole photo on a white tile ('contain').
alter table public.funding_items
  add column image_x smallint not null default 50 check (image_x between 0 and 100),
  add column image_y smallint not null default 50 check (image_y between 0 and 100),
  add column image_fit text not null default 'cover' check (image_fit in ('cover', 'contain'));

grant select (image_x, image_y, image_fit) on public.funding_items to anon;
