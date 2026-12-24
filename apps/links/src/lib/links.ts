/**
 * Linktree content (CLAUDE.md §4) comes from the database at build time (@brickbot/content): the CMS "Linktree" module
 * edits the cards, "Site settings" the social links. Cards with `start` / `end` are filtered at build time and again in
 * the browser (src/scripts/links.ts), so a link disappears on its end date even before the next rebuild.
 */
import type { LinkCard, Social } from '@brickbot/content';
import { content } from './content';

export type { LinkCard, Social };

/** `address`: the line under a card's title, from the CMS or from the target as the CMS stores it (same rule as its status.ts `displayOf`). */
export type Card = LinkCard & { address: string };

/** The website this page links to: SITE_URL at build time (dev builds link to the dev site). The logo and wordmark link to `siteUrl`. */
const SITE = String(import.meta.env.PUBLIC_SITE_URL).replace(/\/$/, '');
export const siteUrl = `${SITE}/en`;

/** Where cards that point at the real website should go in this build ('' on production, else the SITE_URL origin). */
const REWRITE = String(import.meta.env.PUBLIC_REWRITE_BRICKBOT ?? '');
const PRODUCTION_SITE = 'https://brickbot.ro';

/** On a non-production build, an address on exactly https://brickbot.ro moves to the SITE_URL origin (path, query and hash kept). */
export function forThisBuild(href: string, rewrite = REWRITE): string {
  if (!rewrite) return href;
  try {
    const u = new URL(href);
    return u.origin === PRODUCTION_SITE ? rewrite.replace(/\/$/, '') + u.pathname + u.search + u.hash : href;
  } catch { return href; }
}

export async function loadLinks(): Promise<{ links: Card[]; socials: Social[] }> {
  const [links, socials] = await Promise.all([content.loadLinkCards(), content.loadSocials()]);
  // The page's logo already links to the website, so the Website icon is left out (the CMS phone preview does the same).
  return { links: links.map((l) => ({ ...l, href: forThisBuild(l.href), address: l.display.trim() || l.href.trim().replace(/^https?:\/\//, '').replace(/\/$/, '') })), socials: socials.filter((s) => s.id !== 'website') };
}

export function endLabel(end: string): string {
  return new Date(end + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}

/** The status chip of a pinned card: "Until 25 May" while it has an end date (same rule as the CMS phone preview). */
export function chipOf(l: Pick<LinkCard, 'highlighted' | 'end'>): string {
  return l.highlighted && l.end ? `Until ${endLabel(l.end)}` : '';
}
