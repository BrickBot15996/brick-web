-- Highlighted linktree cards are photo-backed: a CDN key, the focal point as CSS object-position ("50% 35%") and one short line.
alter table public.link_cards
  add column image text check (image is null or btrim(image) <> ''),
  add column image_position text check (image_position is null or image_position ~ '^\d{1,3}% \d{1,3}%$'),
  add column note text check (note is null or (btrim(note) <> '' and char_length(note) <= 80));
