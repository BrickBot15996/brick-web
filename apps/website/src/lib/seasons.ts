/** Season helpers. The data comes from the database (`content.loadSeasons()`); the types are the package's. */
import type { Season, Sponsor } from '@brickbot/content';

export type { Award, ExtraEvent, EventOverride, Season } from '@brickbot/content';

/** The season flagged current in the CMS, else the newest. */
export const currentSeasonOf = (seasons: Season[]): Season => seasons.find((s) => s.current) ?? seasons[0];
export const seasonBySlug = (seasons: Season[], slug: string) => seasons.find((s) => s.slug === slug);
/** Awards plus custom events with a result. */
export const totalAwards = (seasons: Season[]) => seasons.reduce((n, s) => n + s.awards.length + s.extraEvents.length, 0);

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
