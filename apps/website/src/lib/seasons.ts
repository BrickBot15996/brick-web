/** Season helpers. The data comes from the database (`content.loadSeasons()`); the types are the package's. */
import type { Season, Sponsor } from '@brickbot/content';

export type { Award, ExtraEvent, EventOverride, Season } from '@brickbot/content';

/** The season flagged current in the CMS, else the newest. */
export const currentSeasonOf = (seasons: Season[]): Season => seasons.find((s) => s.current) ?? seasons[0];
export const seasonBySlug = (seasons: Season[], slug: string) => seasons.find((s) => s.slug === slug);
/** Custom events whose result counts as an award: those with a result and no award linked to them (it would show twice). */
export const extraResults = (s: Season) => s.extraEvents.filter((x) => x.result.en.trim() && !s.awards.some((a) => a.extraId === x.id));

/**
 * The sponsors the site shows: those of the current season, or, before that season has any, of the newest season that has
 * (the board keeps last season's partners until the new ones are added).
 */
export function sponsorsShown(seasons: Season[], sponsors: Sponsor[]): { season: Season | undefined; sponsors: Sponsor[] } {
  const cur = currentSeasonOf(seasons);
  const order = [cur, ...seasons.filter((s) => s !== cur)];
  for (const s of order) {
    const list = sponsors.filter((x) => x.season === s.slug);
    if (list.length) return { season: s, sponsors: list };
  }
  return { season: undefined, sponsors: [] };
}

/**
 * The meta description of a season page, built from what the season actually has (SEO-REVIEW.md M1): its awards,
 * the robot's CAD, the engineering portfolio and, for seasons with official events (`ftc`), the results. About 100 to 155 characters.
 */
export function seasonDescription(season: Season, locale: 'en' | 'ro'): string {
  const years = season.years.replace(/\u2060/g, '');
  const n = season.awards.length + extraResults(season).length;
  const en = locale === 'en';
  const parts = [
    n ? (en ? `${n} award${n === 1 ? '' : 's'}` : n === 1 ? 'un premiu' : `${n} premii`) : '',
    season.robot && season.onshape ? (en ? 'robot CAD' : 'CAD-ul robotului') : season.robot ? (en ? 'the robot' : 'robotul') : '',
    season.portfolio ? (en ? 'engineering portfolio' : 'portofoliul') : '',
    season.ftc && season.current ? (en ? 'competitions' : 'competițiile') : '',
    season.ftc ? (season.current ? (en ? 'results so far' : 'rezultatele de până acum') : en ? 'results' : 'rezultatele') : '',
  ].filter(Boolean);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} ${en ? 'and' : 'și'} ${parts.at(-1)}` : parts[0] ?? '';
  const head = en
    ? `${season.name} ${years}, a FIRST Tech Challenge season of BrickBot, robotics team #15996 from Focșani, Romania`
    : `${season.name} ${years}, un sezon FIRST Tech Challenge al echipei de robotică BrickBot #15996 din Focșani`;
  return list ? `${head}: ${list}.` : `${head}.`;
}
