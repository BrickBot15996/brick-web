/**
 * Social share images (og:image). Each page listed here gets its own 1200×630 card at /og/{name}.jpg: a real photo with
 * the wordmark on it, made at build time by pages/og/[name].jpg.ts. Seasons use their team photo, projects their
 * first photo unless PROJECTS picks another, and Donate the donation pop-up's photo (CMS: Site settings). Pages not listed share brand/og-default.jpg.
 */
import { content } from './content';
import { fullSrc } from './cdn';
import { projectPagesOf } from './projects';
import { SHOW_COVERAGE, type RouteId } from './site';

const PAGES: Partial<Record<RouteId, string>> = {
  about: 'site/story/our-story.nokbu7',
  team: 'site/story/made-at-cnu.bbxuqv',
  gallery: 'gallery/decode/dsc05752.yv8na1',
  projects: 'projects/first-step-into-steam/dsc03616.xmu6re',
  join: 'site/join/load-robotics.hpgpbk',
  partners: 'gallery/biobuzz/dsc03665-1.4mno6y',
  sponsors: 'gallery/decode/gala-sponsorilor.qu7yte',
  press: 'gallery/decode/dsc09653.9pbuvj',
  ...(SHOW_COVERAGE ? { coverage: 'gallery/decode/dsc09653.9pbuvj' } : {}),
  contact: 'site/june-first.p7do4k',
};

/** Project slug → its card's photo, where the first photo isn't the best one. */
const PROJECTS: Record<string, string> = {
  'first-step-into-steam': 'projects/first-step-into-steam/dsc08019.uj866e',
  'industry-connections': 'projects/industry-connections/dsc04148.07ekjp',
  'brick-by-brick-school': 'projects/brick-by-brick-school/dsc07489.pa72lv',
};

let memo: Promise<Map<string, string>> | undefined;

/** Card name → the URL of its photo. */
export const shareImages = () => (memo ??= load());

async function load(): Promise<Map<string, string>> {
  const [media, seasons, projects, settings] = await Promise.all([content.loadMedia(), content.loadSeasons(), content.loadProjects(), content.loadSiteSettings()]);
  // A photo deleted in the CMS falls back to the next choice instead of failing the build.
  const pick = (key?: string) => (key && media.get(key) ? media.img(key) : undefined);
  const out = new Map([['donate', fullSrc(settings.donatePhoto)]]);
  for (const [route, key] of Object.entries(PAGES)) { const photo = pick(key); if (photo) out.set(route, fullSrc(photo)); }
  for (const s of seasons) if (s.teamPhoto) out.set(`season-${s.slug}`, fullSrc(s.teamPhoto));
  for (const p of projectPagesOf(projects)) { const photo = pick(PROJECTS[p.slug]) ?? p.photos[0]?.image; if (photo) out.set(`project-${p.slug}`, fullSrc(photo)); }
  return out;
}
