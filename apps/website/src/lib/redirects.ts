/**
 * The `_redirects` file (CLAUDE.md §3.12): permanent legacy redirects defined here, the CMS short URLs from the database
 * (302, so editors can change or delete them) and the redirect of every external project's page to its destination.
 * Rendered at build time by src/pages/redirects.txt.ts; astro.config.mjs renames it to `_redirects` once the build is done.
 */
import type { Project, Season, ShortUrl } from '@brickbot/content';
import { routes, SHOW_COVERAGE } from './site';
import { currentSeasonOf } from './seasons';

/** Old addresses that stay in force (CLAUDE.md §3.12). */
export const LEGACY_REDIRECTS: [from: string, to: string][] = [
  ['/donate', '/en/donate/'],
  ['/doneaza', '/ro/doneaza/'],
  ['/en/our-team', '/en/team/'],
  ['/en/our-team/', '/en/team/'],
  ['/ro/despre-noi', '/ro/echipa/'],
  ['/ro/despre-noi/', '/ro/echipa/'],
  ['/en/support-us', '/en/partners/'],
  ['/en/support-us/', '/en/partners/'],
  ['/ro/sustine-ne', '/ro/parteneri/'],
  ['/ro/sustine-ne/', '/ro/parteneri/'],
  ['/en/privacy-policy', '/en/privacy/'],
  ['/en/privacy-policy/', '/en/privacy/'],
  ['/en/terms-and-conditions', '/en/terms/'],
  ['/en/terms-and-conditions/', '/en/terms/'],
  ['/projects', '/en/projects/'],
  ['/projects/*', '/en/projects/'],
  ['/ro/projects/*', '/ro/proiecte/'],
];

/**
 * Project pages of the old site (its sitemap listed them under /en/projects/ and /ro/proiecte/). The Vault and Checkpoint
 * have no successor, so they go to the projects page; Sparks goes to FTC Sparks while that project has a page of its own.
 */
const LEGACY_PROJECTS: [oldSlug: string, successor?: string][] = [['the-vault'], ['checkpoint'], ['sparks', 'ftc-sparks']];

/** Top-level names a short URL must not take: the language prefixes, the page slugs, the legacy addresses and files the build writes. */
function reservedSlugs(): Set<string> {
  const out = new Set<string>(['en', 'ro', 'sitemap', 'sitemap-index', 'sitemap.xml', 'robots', 'robots.txt', '404', 'preview', 'fonts', 'og', '_astro', '_headers', '_redirects']);
  // The pages live under /en and /ro; their names are reserved too, since the CMS keeps a short URL from imitating one.
  for (const r of Object.values(routes)) for (const p of [r.en, r.ro]) { const name = p.split('/')[2]; if (name) out.add(name); }
  for (const [from] of LEGACY_REDIRECTS) out.add(from.split('/')[1]);
  return out;
}

const okUrl = (to: string) => /^https?:\/\/\S+$/.test(to);

/** Renders the file. Short URLs that collide or point nowhere valid are skipped with a build warning. */
export function renderRedirects(shorts: ShortUrl[], projects: Project[], seasons: Season[], warn: (msg: string) => void = console.warn): string {
  const reserved = reservedSlugs();
  const lines: string[] = ['# Legacy URLs (CLAUDE.md §3.12), permanent'];
  for (const [from, to] of LEGACY_REDIRECTS) lines.push(`${from}  ${to}  301`);

  // Pages are folders ("/en/contact/"). Without these, Workers answers the slashless form with a 307 (temporary);
  // the old site's URLs were all slashless, so they get a permanent redirect instead (SEO-REVIEW.md M2).
  lines.push('', '# Slashless page addresses, permanent');
  for (const r of Object.values(routes)) if (r !== routes.seasons && (r !== routes.coverage || SHOW_COVERAGE)) for (const path of [r.en, r.ro]) lines.push(`${path.slice(0, -1)}  ${path}  301`);

  // There is no seasons index page: /seasons/ opens the current season. Temporary, since the current season changes each year.
  const current = seasons.length ? currentSeasonOf(seasons) : undefined;
  if (current) {
    lines.push('', '# Seasons: the current season');
    for (const path of [routes.seasons.en, routes.seasons.ro]) lines.push(`${path.slice(0, -1)}  ${path}${current.slug}/  302`, `${path}  ${path}${current.slug}/  302`);
  }

  lines.push('', '# Project pages of the old site, permanent');
  const withPage = new Set(projects.filter((p) => !(p.external && okUrl(p.external))).map((p) => p.slug));
  for (const [old, successor] of LEGACY_PROJECTS) {
    if (withPage.has(old)) continue;   // a current project took the name: its page wins
    for (const base of [routes.projects.en, routes.projects.ro]) {
      const to = successor && withPage.has(successor) ? `${base}${successor}/` : base;
      lines.push(`${base}${old}  ${to}  301`, `${base}${old}/  ${to}  301`);
    }
  }

  const external = projects.filter((p) => p.external && okUrl(p.external));
  if (external.length) {
    lines.push('', '# Projects without a page of their own (CMS "Projects": external link)');
    for (const p of external) {
      for (const base of [`${routes.projects.en}${p.slug}`, `${routes.projects.ro}${p.slug}`]) lines.push(`${base}  ${p.external}  302`, `${base}/  ${p.external}  302`);
    }
  }

  lines.push('', '# Short URLs (CMS "Short URLs")');
  const seen = new Set<string>();
  for (const s of shorts) {
    const slug = s.slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) { warn(`[redirects] short URL "${s.slug}" skipped: not a valid slug.`); continue; }
    if (reserved.has(slug)) { warn(`[redirects] short URL "/${slug}" skipped: the name is taken by a page, a language prefix, a legacy address or a build file.`); continue; }
    if (!okUrl(s.to)) { warn(`[redirects] short URL "/${slug}" skipped: "${s.to}" is not a full http(s) address.`); continue; }
    if (seen.has(slug)) { warn(`[redirects] short URL "/${slug}" appears twice; the first one wins.`); continue; }
    seen.add(slug);
    lines.push(`/${slug}  ${s.to}  302`);
  }
  return lines.join('\n') + '\n';
}
