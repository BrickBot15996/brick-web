-- link_cards.image / image_position / note: the checks that keep a highlighted card's backing image and note sane.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

select has_column('public', 'link_cards', 'image', 'image column exists');
select has_column('public', 'link_cards', 'image_position', 'image_position column exists');
select has_column('public', 'link_cards', 'note', 'note column exists');

select lives_ok($$insert into public.link_cards (title, url, highlighted, image, image_position, note)
  values ('ok', 'https://brickbot.ro', true, 'links/a.webp', '50% 35%', 'One short line.')$$, 'a full highlighted card is accepted');
select lives_ok($$insert into public.link_cards (title, url) values ('plain', 'https://brickbot.ro')$$, 'the new columns are optional');
select lives_ok($$insert into public.link_cards (title, url, image_position) values ('edge', 'https://brickbot.ro', '100% 0%')$$, '100% 0% is a valid position');

select throws_ok($$insert into public.link_cards (title, url, image_position) values ('x', 'https://brickbot.ro', 'center')$$, '23514', null, 'a keyword position is refused');
select throws_ok($$insert into public.link_cards (title, url, image_position) values ('x', 'https://brickbot.ro', '50%35%')$$, '23514', null, 'a position needs the space');
select throws_ok($$insert into public.link_cards (title, url, note) values ('x', 'https://brickbot.ro', repeat('a', 81))$$, '23514', null, 'a note over 80 characters is refused');
select throws_ok($$insert into public.link_cards (title, url, note) values ('x', 'https://brickbot.ro', '   ')$$, '23514', null, 'a blank note is refused');
select throws_ok($$insert into public.link_cards (title, url, image) values ('x', 'https://brickbot.ro', '  ')$$, '23514', null, 'a blank image key is refused');

select * from finish();
rollback;
