/**
 * JSON-LD structured data (schema.org). Every page carries the same graph of who we are (the association, the team,
 * the school and the website), and deep pages add their own nodes: a breadcrumb trail, a blog post, an upcoming event.
 * The nodes point at each other by `@id`, so search engines read them as one entity, not as unrelated copies.
 * All facts come from the CMS (site settings, press kit) or from `site` in site.ts; nothing here is typed twice.
 */
import type { Post, Project, SiteSettings } from '@brickbot/content';
import { site, routes, type Locale } from './site';
import { cdn } from './cdn';

type Node = Record<string, unknown>;

export const ids = (origin: string) => ({
  association: `${origin}/#association`,
  team: `${origin}/#team`,
  school: `${origin}/#school`,
  website: `${origin}/#website`,
});

const abs = (origin: string, path: string) => new URL(path, origin + '/').href;

/** The association, the team, the school and the website. `about` is the press kit's short description of the team. */
export function identityNodes(settings: SiteSettings, about: string, origin: string, locale: Locale): Node[] {
  const id = ids(origin);
  const logo = { '@type': 'ImageObject', url: abs(origin, cdn('brand/logo.png')), width: 1304, height: 928 };
  // The Romanian address is the official one; its first part is the street ("Str. Cezar Bolliac nr. 15").
  const address = {
    '@type': 'PostalAddress',
    streetAddress: settings.address.ro.split(',')[0].trim(),
    addressLocality: site.locality,
    postalCode: site.postalCode,
    addressRegion: site.region,
    addressCountry: site.country,
  };
  const profiles = settings.socials.filter((s) => s.id !== 'email' && s.id !== 'website' && /^https?:\/\//.test(s.href)).map((s) => s.href);
  if (settings.mapsLink) profiles.push(settings.mapsLink);

  return [
    {
      '@type': 'NGO',
      '@id': id.association,
      name: settings.association.name,
      url: abs(origin, routes.home[locale]),
      taxID: settings.association.cif,
      email: settings.email,
      logo,
      address,
      ...(settings.mapsLink && { hasMap: settings.mapsLink }),
      sameAs: profiles,
    },
    {
      '@type': 'SportsTeam',
      '@id': id.team,
      name: site.name,
      alternateName: [`FTC Team ${site.team}`, `${site.name} #${site.team}`],
      ...(about.trim() && { description: about.trim() }),
      sport: 'FIRST Tech Challenge robotics',
      foundingDate: String(site.founded),
      url: abs(origin, routes.home[locale]),
      logo,
      email: settings.email,
      location: { '@type': 'Place', address },
      parentOrganization: { '@id': id.association },
      memberOf: { '@id': id.school },
      // the team's official record and its statistics page; the association has neither
      sameAs: [...profiles, `https://ftc-events.firstinspires.org/team/${site.team}`, `https://ftcscout.org/teams/${site.team}`],
    },
    {
      '@type': 'HighSchool',
      '@id': id.school,
      name: 'Colegiul Național „Unirea” Focșani',
      alternateName: '“Unirea” National College Focșani',
      url: site.links.school,
      address: { '@type': 'PostalAddress', addressLocality: site.locality, addressRegion: site.region, addressCountry: site.country },
    },
    {
      '@type': 'WebSite',
      '@id': id.website,
      name: site.name,
      url: abs(origin, routes.home[locale]),
      inLanguage: locale,
      publisher: { '@id': id.association },
      about: { '@id': id.team },
    },
  ];
}

/** Home › … › this page. `trail` excludes Home; the last item is the page itself. */
export function breadcrumbNode(origin: string, locale: Locale, trail: { name: string; path: string }[]): Node {
  const items = [{ name: site.name, path: routes.home[locale] }, ...trail];
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: abs(origin, it.path) })),
  };
}

/** A BrickLog post. No person is named as author (CLAUDE.md §3.6): the association writes and publishes it. */
export function postNode(origin: string, locale: Locale, post: Post, path: string, image?: string): Node {
  const id = ids(origin);
  return {
    '@type': 'BlogPosting',
    '@id': `${abs(origin, path)}#post`,
    headline: post.title[locale],
    description: post.excerpt[locale],
    datePublished: post.date,
    dateModified: post.updated || post.date,
    inLanguage: locale,
    mainEntityOfPage: abs(origin, path),
    ...(image && { image: abs(origin, image) }),
    author: { '@id': id.association },
    publisher: { '@id': id.association },
    isPartOf: { '@id': id.website },
  };
}

/** A competition the team is registered for. Dates are YYYY-MM-DD. */
export function eventNode(origin: string, e: { name: string; start: string; end: string; venue: string | null; place: string; url: string; remote: boolean }): Node {
  const id = ids(origin);
  return {
    '@type': 'SportsEvent',
    name: e.name,
    startDate: e.start,
    endDate: e.end,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: e.remote ? 'https://schema.org/OnlineEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode',
    location: e.remote
      ? { '@type': 'VirtualLocation', url: e.url }
      : { '@type': 'Place', name: e.venue ?? e.place, address: e.place },
    url: e.url,
    sport: 'FIRST Tech Challenge robotics',
    competitor: { '@id': id.team },
  };
}

/** The next edition of a project we organise (Focșani Tech Challenge), held in our town. `day` is YYYY-MM-DD. */
export function editionNode(origin: string, locale: Locale, p: Project, day: string, path: string): Node {
  const id = ids(origin);
  return {
    '@type': 'SportsEvent',
    name: `${p.name[locale]} ${day.slice(0, 4)}`,
    description: p.summary[locale],
    startDate: day,
    endDate: day,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: site.locality, address: { '@type': 'PostalAddress', addressLocality: site.locality, addressRegion: site.region, addressCountry: site.country } },
    url: abs(origin, path),
    sport: 'FIRST Tech Challenge robotics',
    organizer: [{ '@id': id.association }, { '@id': id.team }],
  };
}

/** The `<script type="application/ld+json">` body; `<` is escaped so no string in the data can close the script. */
export function jsonLd(nodes: Node[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
}
