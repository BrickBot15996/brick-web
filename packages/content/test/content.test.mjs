// node --test packages/content/test: mapping, media URLs, rich text and validation, on fixture rows (no network).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MediaIndex, middleWidth } from '../src/media.ts';
import { renderRichText } from '../src/richtext.ts';
import { parseRows, createContentClient } from '../src/content.ts';
import * as map from '../src/map.ts';
import * as s from '../src/schemas.ts';

const bi = (t) => ({ en: t, ro: t });
const media = new MediaIndex([
  { key: 'seasons/decode/team-photo.k3f9a2', kind: 'image', width: 3000, height: 2000, widths: [480, 960, 1600, 2560], poster: null },
  { key: 'seasons/decode/small.aaaaaa', kind: 'image', width: 500, height: 300, widths: [480], poster: null },
  { key: 'brand/logo.svg', kind: 'svg', width: null, height: null, widths: null, poster: null },
  { key: 'gallery/general/clip.mp4', kind: 'video', width: 1920, height: 1080, widths: null, poster: 'gallery/general/clip.poster.webp' },
], 'https://cdn.test/');

test('img: CMS raster builds srcset and a middle src', () => {
  const i = media.img('seasons/decode/team-photo.k3f9a2');
  assert.equal(i.src, 'https://cdn.test/seasons/decode/team-photo.k3f9a2-960.webp');
  assert.equal(i.srcset, [480, 960, 1600].map((w) => `https://cdn.test/seasons/decode/team-photo.k3f9a2-${w}.webp ${w}w`).join(', '));
  assert.deepEqual([i.width, i.height], [3000, 2000]);
});
test('img: only-small raster uses its smallest width', () => assert.equal(media.img('seasons/decode/small.aaaaaa').src, 'https://cdn.test/seasons/decode/small.aaaaaa-480.webp'));
test('img: svg is one file', () => { const i = media.img('brand/logo.svg'); assert.equal(i.src, 'https://cdn.test/brand/logo.svg'); assert.equal(i.srcset, undefined); });
test('img: hand-uploaded placeholder has no srcset and no size', () => {
  const i = media.img('seasons/decode/team-photo.webp');
  assert.deepEqual(i, { key: 'seasons/decode/team-photo.webp', src: 'https://cdn.test/seasons/decode/team-photo.webp' });
});
test('img: full URLs pass through; maybe(null) is null', () => {
  assert.equal(media.img('https://x.test/a.pdf').src, 'https://x.test/a.pdf');
  assert.equal(media.maybe(null), null);
});
test('poster: media row poster, else the .poster.webp next to a hand-uploaded mp4', () => {
  assert.equal(media.poster('gallery/general/clip.mp4')?.src, 'https://cdn.test/gallery/general/clip.poster.webp');
  assert.equal(media.poster('gallery/decode/x.mp4')?.src, 'https://cdn.test/gallery/decode/x.poster.webp');
});
test('middleWidth', () => { assert.equal(middleWidth([2560, 480, 1600, 960]), 960); assert.equal(middleWidth([1600, 2560]), 1600); });

test('richtext: escapes and renders marks, lists, links', () => {
  const html = renderRichText({ type: 'doc', content: [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'A <b>' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'hi', marks: [{ type: 'bold' }, { type: 'link', attrs: { href: 'https://a.test' } }] }, { type: 'text', text: 'x', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }] },
    { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'one' }] }] }] },
    { type: 'image', attrs: { src: 'https://cdn.test/a.webp', alt: 'a "b"' } },
  ] });
  assert.equal(html, '<h2>A &lt;b&gt;</h2><p><a href="https://a.test" rel="noopener"><strong>hi</strong></a>x</p><ul><li><p>one</p></li></ul><img src="https://cdn.test/a.webp" alt="a &quot;b&quot;" loading="lazy" decoding="async">');
});

test('mapSeasons: newest first, awards and extras attached, years get word joiners', () => {
  const seasons = [
    { id: 'skystone', game: 'SKYSTONE', years: '2019–20', start_year: 2019, ftc: null, current: false, game_logo: null, team_photo: null, robot: null, onshape: '', portfolio_pdf: null, portfolio_cover: null },
    { id: 'decode', game: 'DECODE', years: '2025–26', start_year: 2025, ftc: 2025, current: true, game_logo: null, team_photo: 'seasons/decode/team-photo.k3f9a2', robot: null, onshape: 'https://cad.onshape.com/x', portfolio_pdf: 'seasons/decode/portfolio.k3f9a3.pdf', portfolio_cover: null },
  ];
  const out = map.mapSeasons(seasons,
    [{ season_id: 'decode', code: 'ROELT', rank: 2, result: bi('Finalist'), note: '' }],
    [{ id: 'e1', season_id: 'decode', name: bi('Cup'), date: '2025-08', place: bi('RO'), place_url: '', result: bi('Win') }],
    [{ id: 'a1', season_id: 'decode', name: bi('Think'), event: bi('East'), event_code: 'ROELT', extra_id: null, type: 'Think' }], media);
  assert.deepEqual(out.map((x) => x.slug), ['decode', 'skystone']);
  assert.equal(out[0].years, '2025⁠–⁠26');
  assert.equal(out[0].current, true); assert.equal(out[1].current, undefined);
  assert.equal(out[0].teamPhoto?.width, 3000);
  assert.equal(out[0].portfolio?.pdf, 'seasons/decode/portfolio.k3f9a3.pdf');
  assert.equal(out[0].awards[0].at, 'ROELT');
  assert.equal(out[0].extraEvents[0].placeUrl, '');
  assert.equal(out[0].eventOverrides[0].rank, 2);
  assert.equal(out[1].ftc, undefined);
});

const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] }] };
const post = (o) => ({ id: 'p', slug: 'a', title: bi('t'), excerpt: bi('e'), body: { en: doc, ro: doc }, cover: null, topics: [], projects: [], season_id: null, status: 'published', publish_at: null, published_at: '2026-01-02T00:00:00Z', post_date: null, seo: { title: bi(''), description: bi('') }, updated_at: '2026-01-02T00:00:00Z', ...o });
test('mapBlog: only live posts, newest first, scheduled uses publish_at', () => {
  const now = new Date('2026-06-01T00:00:00Z');
  const b = map.mapBlog([], [], [
    post({ id: '1', published_at: '2026-01-02T00:00:00Z' }),
    post({ id: '2', status: 'scheduled', published_at: null, publish_at: '2026-03-01T00:00:00Z' }),
    post({ id: '3', status: 'scheduled', published_at: null, publish_at: '2026-09-01T00:00:00Z' }),
    post({ id: '4', status: 'draft', published_at: null }),
  ], media, now);
  assert.deepEqual(b.posts.map((p) => p.id), ['2', '1']);
  assert.equal(b.posts[0].html.en, '<p>Hello</p>');
  assert.equal(b.posts[0].slug.ro, 'a');
});

test('mapLinkCards: sorted, nulls become undefined, image resolved', () => {
  const rows = [
    { id: 'b', title: 'B', display_url: 'x.ro/b', url: 'https://x.ro/b', icon: null, highlighted: false, starts_on: null, ends_on: null, sort: 1, image: null, image_position: null, note: null },
    { id: 'a', title: 'A', display_url: '', url: 'https://x.ro/a', icon: null, highlighted: true, starts_on: '2027-01-01', ends_on: '2027-05-25', sort: 0, image: 'seasons/decode/team-photo.k3f9a2', image_position: '50% 35%', note: 'Hi' },
  ];
  const c = map.mapLinkCards(parseRows('link_cards', s.linkCard, rows), media);
  assert.deepEqual(c.map((x) => x.id), ['a', 'b']);
  assert.equal(c[0].image?.srcset?.includes('960w'), true);
  assert.equal(c[0].end, '2027-05-25'); assert.equal(c[1].end, undefined); assert.equal(c[1].image, undefined);
});

test('mapSocials: sorted with labels', () => {
  const out = map.mapSocials([{ network: 'email', url: 'mailto:a@b.ro', sort: 1 }, { network: 'instagram', url: 'https://i.test', sort: 0 }]);
  assert.deepEqual(out.map((x) => [x.id, x.label]), [['instagram', 'Instagram'], ['email', 'Email']]);
});

test('parseRows names the table, row and field of bad data', () => {
  assert.throws(() => parseRows('seasons', s.season, [{ id: 'decode', game: 'D', years: '2025-26' }]), /table "seasons", row decode: years/);
});

test('createContentClient fails loudly without env', () => {
  assert.throws(() => createContentClient({}), /Set SUPABASE_URL and SUPABASE_ANON_KEY/);
});

test('mapSettings: natie_bar resolves through the media index; null leaves it out', () => {
  const row = { id: 1, email: 'a@b.c', address: bi('x'), maps_embed: '', maps_link: '', association_name: 'A', cif: '1', bank: 'B', branch: bi('x'), iban: 'RO00', iban_ron: null, natie_bar: 'brand/logo.svg', donate_photo: 'gallery/a.webp' };
  const parsed = s.settings.parse(row);
  assert.equal(map.mapSettings(parsed, [], media).natieBar?.src, 'https://cdn.test/brand/logo.svg');
  assert.equal(map.mapSettings(parsed, [], media).donatePhoto.src, 'https://cdn.test/gallery/a.webp');
  assert.equal(map.mapSettings(s.settings.parse({ ...row, natie_bar: null }), [], media).natieBar, undefined);
});

test('mapSponsors: in the order the database gives', () => {
  const row = (id) => ({ id, name: id, logo: null, website: '', season_id: 'decode' });
  assert.deepEqual(map.mapSponsors([row('a'), row('b'), row('c')], ['c', 'a', 'b'], media).map((x) => x.id), ['c', 'a', 'b']);
});

test('mapCoverage: stories and their articles newest first; bad links and dates are refused', () => {
  const art = (date) => ({ outlet: 'O', date, headline: 'H', url: 'https://o.test/' + date });
  const row = (id, ...dates) => ({ id, title: bi(id), photo: 'brand/logo.svg', featured: false, articles: dates.map(art) });
  const out = map.mapCoverage([row('old', '2018-03-01'), row('new', '2026-03-02', '2026-04-09'), row('mid', '2026-04-01')], media);
  assert.deepEqual(out.map((x) => [x.id, x.articles[0].date]), [['new', '2026-04-09'], ['mid', '2026-04-01'], ['old', '2018-03-01']]);
  for (const bad of [{ ...art('2026-01-01'), url: 'javascript:alert(1)' }, art('2026-01')]) assert.equal(s.pressStory.safeParse({ ...row('x', '2026-01-01'), articles: [bad] }).success, false);
  assert.equal(s.pressStory.safeParse(row('empty')).success, false);
});
