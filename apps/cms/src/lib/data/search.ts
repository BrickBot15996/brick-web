import { useQuery } from '@tanstack/react-query';
import { can, moduleById, moduleForPath, MODULES } from '../modules';
import type { CmsModule } from '../modules';
import type { Session } from './types';

/** A result a module's provider returns. `hint` is the short dimmed context: "Project", "Sponsor · 2025–26". */
export interface SearchItem { id: string; label: string; hint: string; href: string }
/** A result after aggregation: the module that produced it (for its icon). */
export interface SearchHit extends SearchItem { module: string }
/** A module's search. Called with the raw query; return the best few (≤ 5) matches. Use `rankSearch` for the matching. */
export type SearchProvider = (query: string) => SearchItem[] | Promise<SearchItem[]>;

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Accent- and case-insensitive substring match: label-prefix first, then earliest hit; top 5. `text` is what to match against. */
export function rankSearch<T extends { label: string }>(query: string, items: { item: T; text: string }[], limit = 5): T[] {
  const n = norm(query).trim();
  if (!n) return [];
  return items
    .map(({ item, text }) => ({ item, at: norm(text).indexOf(n), starts: norm(item.label).startsWith(n) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => Number(b.starts) - Number(a.starts) || a.at - b.at)
    .map((x) => x.item)
    .slice(0, limit);
}

// The module registry hands its providers over once, at load (modules/index.ts). The core never imports the modules.
let providers: { module: string; search: SearchProvider }[] = [];
export function setSearchProviders(list: { module: string; search: SearchProvider }[]): void {
  providers = list;
}

/** Runs every provider whose module the member may use, in registry order. One failing provider does not hide the others. */
async function runSearch(query: string, permissions: readonly string[]): Promise<SearchHit[]> {
  const eligible = providers.filter((p) => { const m = moduleById(p.module); return m && can(permissions, m.requires); });
  const results = await Promise.all(eligible.map(async (p) => {
    try { return (await p.search(query)).map((h): SearchHit => ({ ...h, module: p.module })); } catch { return []; }
  }));
  // Names that start with the query come first, whichever module they are from.
  const q = norm(query).trim();
  const starts = (h: SearchHit) => Number(norm(h.label).startsWith(q));
  return results.flat().sort((a, b) => starts(b) - starts(a));
}

export const searchKey = (q: string, permissions: readonly string[]) => ['search', q, [...permissions].sort().join(',')] as const;

/** The jump palette's items. Mutations invalidate ['search'] automatically (see useContentMutation). */
export function useSearch(query: string, session: Pick<Session, 'permissions'>) {
  const q = query.trim();
  return useQuery({
    queryKey: searchKey(q, session.permissions),
    queryFn: () => runSearch(q, session.permissions),
    enabled: q.length > 0,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });
}

// ───────── places: every module, tab and notable section, findable by everyday words ─────────

export interface Place { label: string; hint: string; href: string; icon: CmsModule['icon']; rank: number }

/** Extra words a module answers to, comma separated (English and common Romanian). */
const WORDS: Record<string, string> = {
  media: 'files, upload, images, fisiere, incarca',
  'home-faq': 'home page, start, acasa, prima pagina',
  team: 'about, story, team, despre, echipa, istorie',
  gallery: 'photos, videos, clips, galerie, poze',
  seasons: 'seasons, awards, events, results, robot, sezoane, sezon, premii, evenimente',
  projects: 'projects, proiecte',
  blog: 'blog, bricklog, news, posts, articles, stiri, articole',
  join: 'join, apply, recruits, alatura-te, recrutare, inscriere',
  support: 'sponsors, support, partners, sponsori, parteneri',
  coverage: 'press coverage, articles, news, media appearances, aparitii in presa, articole, stiri',
  press: 'press, media kit, presa',
  settings: 'settings, setari, contact, footer',
  linktree: 'links, linktree, cards, linkuri',
  'short-urls': 'short links, redirects, url, address',
  donate: 'donations, shop, donatii, doneaza',
  users: 'invite, members, accounts, membri, conturi',
  permissions: 'roles, access, permisiuni',
  audit: 'history, changes, log, istoric, modificari',
};

/** [label, where it is, address, words] */
const SECTIONS: [string, string, string, string][] = [
  ['Hero photo', 'Homepage / Hero', '/home-faq/hero', 'hero, banner, video, main photo, poza principala'],
  ['Tagline and intro', 'Homepage / Hero', '/home-faq/hero', 'slogan, motto, welcome text'],
  ['Impact numbers', 'Homepage', '/home-faq/impact', 'impact, stats, statistics, years, people reached, cifre'],
  ['FAQ', 'Homepage', '/home-faq/faq', 'questions, answers, intrebari'],
  ['Form 230 dates', 'Homepage', '/home-faq/form-230', 'formular 230, tax, 3.5%, callout'],
  ['Timeline', 'Story & team', '/team/timeline', 'milestones, history, our story, istorie, povestea'],
  ['Mission text', 'Story & team / Mission', '/team/mission', 'mission, goals, values, what our students do, misiune, valori'],
  ['Team photo', 'Story & team / Mission', '/team/mission', 'team photo, group photo, poza echipei, echipa'],
  ['Season team photo', 'Seasons & awards / current season', '/seasons', 'team photo, group photo, poza echipei, echipa'],
  ['Robot and portfolio', 'Seasons & awards / current season', '/seasons', 'robot, onshape, cad, engineering portfolio, pdf, portofoliu'],
  ['Events and results', 'Seasons & awards / current season', '/seasons', 'events, results, rank, competition, rezultate, competitii'],
  ['Awards', 'Seasons & awards', '/seasons/awards', 'awards, prizes, trophies, premii'],
  ['Topics', 'BrickLog', '/blog/topics', 'topics, tags, categories, subiecte'],
  ['Departments', 'Join page', '/join', 'join, departments, requirements, who can join, departamente, alatura-te'],
  ['Sponsorship packages', 'Sponsors / Packages', '/support/tiers', 'partners, partnership, sponsorship, tiers, benefits, bronze, gold, pachete, parteneri, sponsori'],
  ['Sponsor deck and contract', 'Sponsors / Documents', '/support/documents', 'deck, contract, pdf, partners, documente, parteneri'],
  ['Sponsor logos', 'Sponsors', '/support/sponsors', 'logo, sigla, sponsori'],
  ['Press logos', 'Press kit', '/press', 'logo, wordmark, sigla, brand'],
  ['Contact email', 'Site settings', '/settings#contact', 'email, contact'],
  ['Address and map', 'Site settings', '/settings#address', 'address, google maps, adresa, harta'],
  ['IBAN and association details', 'Site settings', '/settings#association', 'iban, bank, cif, association, asociatie, banca, cont, doneaza'],
  ['Donation pop-up photo', 'Site settings', '/settings#donation', 'donate, popup, doneaza, donatii'],
  ['Footer logos', 'Site settings', '/settings#footer', 'footer, logo, natie prin educatie, sigla'],
  ['Social links', 'Site settings', '/settings#socials', 'instagram, facebook, tiktok, linkedin, youtube, github, socials, retele'],
  ['Social icon order', 'Linktree', '/linktree', 'instagram, facebook, tiktok, socials, order'],
  ['Donation items', 'Donation site', '/donate/items', 'items, catalogue, prices, produse, doneaza'],
  ['Donor names', 'Donation site / Donations', '/donate/donations', 'donors, moderation, donations, donatori'],
];

/**
 * Where the member may go for these words. Rank: 0 the name starts with them, 1 a keyword does, 2 each word typed starts
 * some word of the name or keywords, 3 they appear inside the name. Ties keep list order, modules first.
 */
export function searchPlaces(query: string, permissions: readonly string[]): Place[] {
  const n = norm(query).trim();
  if (!n) return [];
  const all = [
    ...MODULES.filter((m) => m.id !== 'home').map((m) => ({ label: m.label, hint: m.blurb, href: m.path, words: WORDS[m.id] ?? '' })),
    ...SECTIONS.map(([label, hint, href, words]) => ({ label, hint, href, words })),
  ];
  const out: Place[] = [];
  for (const p of all) {
    const m = moduleForPath(p.href.split('#')[0]);
    if (!m || !can(permissions, m.requires)) continue;
    const label = norm(p.label);
    const keys = p.words.split(', ').map(norm);
    const words = `${label} ${keys.join(' ')}`.split(/\s+/);
    const rank = label.startsWith(n) ? 0 : keys.some((k) => k.startsWith(n)) ? 1 : n.split(/\s+/).every((t) => words.some((w) => w.startsWith(t))) ? 2 : label.includes(n) ? 3 : -1;
    if (rank >= 0) out.push({ label: p.label, hint: p.hint, href: p.href, icon: m.icon, rank });
  }
  return out.sort((a, b) => a.rank - b.rank);
}
