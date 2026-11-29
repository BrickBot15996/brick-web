/**
 * Linktree content (CLAUDE.md §4) comes from the database at build time (@brickbot/content): the CMS "Linktree" module
 * edits the cards, "Site settings" the social links. Cards with `start` / `end` are filtered at build time and again in
 * the browser (src/scripts/links.ts), so a link disappears on its end date even before the next rebuild.
 */
import type { LinkCard, Social } from '@brickbot/content';
import { content } from './content';

export type { LinkCard, Social };

/** The website this page links to: SITE_URL at build time (dev builds link to the dev site). The logo and wordmark link to `siteUrl`. */
const SITE = String(import.meta.env.PUBLIC_SITE_URL).replace(/\/$/, '');
export const siteUrl = `${SITE}/en`;

export async function loadLinks(): Promise<{ links: LinkCard[]; socials: Social[] }> {
  const [links, socials] = await Promise.all([content.loadLinkCards(), content.loadSocials()]);
  // The page's logo already links to the website, so the Website icon is left out (the CMS phone preview does the same).
  return { links, socials: socials.filter((s) => s.id !== 'website') };
}

/** Live today? Dates are inclusive and compared as calendar days. */
export function isLive(l: Pick<LinkCard, 'start' | 'end'>, now = new Date()): boolean {
  const day = now.toISOString().slice(0, 10);
  return (!l.start || day >= l.start) && (!l.end || day <= l.end);
}

export function endLabel(end: string): string {
  return new Date(end + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}

/** The status chip of a pinned card: "Until 25 May" while it has an end date (same rule as the CMS phone preview). */
export function chipOf(l: Pick<LinkCard, 'highlighted' | 'end'>): string {
  return l.highlighted && l.end ? `Until ${endLabel(l.end)}` : '';
}
