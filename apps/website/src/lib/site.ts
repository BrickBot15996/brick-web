/** Routes and the few site-wide facts that stay in code. Contact details, address, association and socials come from the CMS (`content.loadSiteSettings()`). */
export type Locale = 'en' | 'ro';

/** Translated routes (CLAUDE.md §3 sitemap). */
export const routes = {
  home: { en: '/en/', ro: '/ro/' },
  about: { en: '/en/about/', ro: '/ro/despre/' },
  team: { en: '/en/team/', ro: '/ro/echipa/' },
  gallery: { en: '/en/gallery/', ro: '/ro/galerie/' },
  seasons: { en: '/en/seasons/', ro: '/ro/sezoane/' },
  projects: { en: '/en/projects/', ro: '/ro/proiecte/' },
  blog: { en: '/en/blog/', ro: '/ro/blog/' },
  join: { en: '/en/join/', ro: '/ro/alatura-te/' },
  partners: { en: '/en/partners/', ro: '/ro/parteneri/' },
  donate: { en: '/en/donate/', ro: '/ro/doneaza/' },
  sponsors: { en: '/en/sponsors/', ro: '/ro/sponsori/' },
  press: { en: '/en/press/', ro: '/ro/presa/' },
  /** Hidden outside local development: see SHOW_COVERAGE. */
  coverage: { en: '/en/in-the-press/', ro: '/ro/aparitii-in-presa/' },
  contact: { en: '/en/contact/', ro: '/ro/contact/' },
  terms: { en: '/en/terms/', ro: '/ro/termeni-si-conditii/' },
  privacy: { en: '/en/privacy/', ro: '/ro/politica-de-confidentialitate/' },
} as const satisfies Record<string, Record<Locale, string>>;

/**
 * "In the press" waits for the owner's go-ahead: the page, its menu and footer links and its sitemap entry exist only in `pnpm dev`.
 * To publish it, set this to true and give the CMS editor its "view on the site" link (apps/cms modules/coverage).
 */
export const SHOW_COVERAGE: boolean = import.meta.env.DEV;

export type RouteId = keyof typeof routes;

export const site = {
  name: 'BrickBot',
  team: 15996,
  founded: 2016,
  legalName: 'Asociația BrickBot',
  locality: 'Focșani',
  postalCode: '620167',
  region: 'Vrancea',
  country: 'RO',
  /** External destinations (the short URLs in §3.12 point at the same places). */
  links: {
    apply: 'https://forms.gle/kr4LBrLzFzvTW4S18',
    stripe: 'https://donate.stripe.com/00w6oI2wK5wBfQT0Sw5J602',
    natie: 'https://natieprineducatie.ro',
    first: 'https://www.firstinspires.org/robotics/ftc',
    school: 'https://cnu.lufo.ro',
  },
} as const;

/** True while Form 230 can still be filed: today falls in the window the CMS ("Home & FAQ") sets, ends included. */
export function form230Open(w: { start: string; end: string }, now = new Date()): boolean {
  const day = now.toISOString().slice(0, 10);
  return day >= w.start && day <= w.end;
}
