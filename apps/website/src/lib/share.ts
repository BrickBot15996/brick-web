/**
 * Social share images (og:image). Each page listed here gets its own 1200×630 card at /og/{name}.jpg: a real photo with
 * the wordmark on it, made at build time by pages/og/[name].jpg.ts. Seasons use their team photo and projects their first
 * photo, so new ones get a card without any work. Pages not listed share brand/og-default.jpg.
 */
import { content } from './content';
import { fullSrc } from './cdn';
import { projectPagesOf } from './projects';
import type { RouteId } from './site';

const PAGES: Partial<Record<RouteId, string>> = {
  about: 'site/story/our-story.nokbu7',
  team: 'site/story/made-at-cnu.bbxuqv',
  gallery: 'gallery/decode/dsc05752.yv8na1',
  projects: 'site/home/balcescu-field.t03cj8',
  join: 'site/join/load-robotics.hpgpbk',
  partners: 'site/home/robot-on-field.fp4ozu',
  donate: 'site/join/working-on-robot.fixm5p',
  sponsors: 'gallery/decode/gala-sponsorilor.qu7yte',
  press: 'gallery/decode/dsc09653.9pbuvj',
  contact: 'site/june-first.p7do4k',
};

let memo: Promise<Map<string, string>> | undefined;

/** Card name → the URL of its photo. */
export const shareImages = () => (memo ??= load());

async function load(): Promise<Map<string, string>> {
  const [media, seasons, projects] = await Promise.all([content.loadMedia(), content.loadSeasons(), content.loadProjects()]);
  const out = new Map(Object.entries(PAGES).map(([route, key]) => [route, fullSrc(media.img(key))]));
  for (const s of seasons) if (s.teamPhoto) out.set(`season-${s.slug}`, fullSrc(s.teamPhoto));
  for (const p of projectPagesOf(projects)) if (p.photos[0]) out.set(`project-${p.slug}`, fullSrc(p.photos[0].image));
  return out;
}
