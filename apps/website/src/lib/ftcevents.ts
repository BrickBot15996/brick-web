/**
 * Official events and results from FIRST's FTC Events API, read at build time (CLAUDE.md §3.5). FTCScout supplies one thing:
 * each league meet's own rank. Responses are cached on disk for a day so dev reloads don't hammer the APIs; a request that still
 * fails after its retries is reported in the build log and its data is left out. No match lists or scores are shown, only rank and alliance result.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const API = 'https://ftc-api.firstinspires.org/v2.0';
const SCOUT = 'https://api.ftcscout.org/rest/v1';
const TEAM = 15996;
const CACHE = join(process.cwd(), 'node_modules', '.cache', 'ftcevents');
const DAY = 24 * 60 * 60 * 1000;
const TRIES = 8;
/** FTCScout refuses bursts (HTTP 429 with Retry-After), and a build without a cache asks for every season at once: all requests wait it out together. */
let resumeAt = 0;
const sleep = (ms: number) => new Promise<void>((done) => { if (ms > 0) setTimeout(done, ms); else done(); });

/** FTC Events needs the key from SETUP.md "FTC Events". A build without it fails, so the live site keeps its events tables. */
function official<T>(path: string): Promise<T | null> {
  const { FTC_EVENTS_USERNAME: user, FTC_EVENTS_TOKEN: token } = process.env;
  if (!user || !token) {
    if (import.meta.env.PROD) throw new Error('FTC_EVENTS_USERNAME and FTC_EVENTS_TOKEN are not set (SETUP.md "FTC Events").');
    return Promise.resolve(null);
  }
  return get<T>(API + path, { Authorization: `Basic ${Buffer.from(`${user}:${token}`).toString('base64')}` });
}

async function get<T>(url: string, headers: Record<string, string> = {}): Promise<T | null> {
  const file = join(CACHE, url.replace(/[^a-z0-9]+/gi, '_') + '.json');
  try {
    if (existsSync(file) && Date.now() - statSync(file).mtimeMs < DAY) return JSON.parse(readFileSync(file, 'utf8'));
  } catch { /* stale or unreadable cache: refetch */ }
  for (let attempt = 1; ; attempt++) {
    let why: string;
    try {
      await sleep(resumeAt - Date.now());
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
      if (res.ok) {
        const data = (await res.json()) as T;
        mkdirSync(CACHE, { recursive: true });
        writeFileSync(file, JSON.stringify(data));
        return data;
      }
      why = `HTTP ${res.status}`;
      if (res.status === 429) resumeAt = Math.max(resumeAt, Date.now() + (Number(res.headers.get('retry-after')) || 10) * 1000 + 500);
      else if (res.status < 500) attempt = TRIES; // a 404 stays a 404
    } catch (e) {
      why = String(e);
    }
    if (attempt >= TRIES) {
      console.warn(`[events] ${url}: ${why}. This data is missing from the season pages of this build.`);
      return null;
    }
  }
}

interface ApiEvent {
  code: string; divisionCode: string | null; name: string; dateStart: string; dateEnd: string; typeName: string; remote: boolean;
  venue: string | null; city: string | null; stateprov: string | null; country: string | null;
}
interface Ranking { rank: number; matchesPlayed: number }
interface ScoutTeamEvent { eventCode: string; stats: { rank?: number; qualMatchesPlayed?: number } | null }

export interface OfficialEvent {
  code: string;
  name: string;
  start: string;           // ISO date
  end: string;
  place: string;           // "Houston, TX, USA"
  venue: string | null;
  remote: boolean;
  rank: number | null;     // qualification rank
  played: boolean;         // the team played at least one qualification match (false: registered but never ranked)
  alliance: 'winner' | 'finalist' | 'division-winner' | 'division-finalist' | null;
  url: string;             // the event on ftc-events.firstinspires.org
}

/** The best alliance result among an event's awards. At a division event (it has a parent), a plain Winning/Finalist Alliance is a division result. */
export function allianceOf(awards: string[], isDivision: boolean): OfficialEvent['alliance'] {
  const has = (what: string, division: boolean) => awards.some((n) => n.includes(`${what} Alliance`) && /Division/.test(n) === division);
  if (has('Winning', false)) return isDivision ? 'division-winner' : 'winner';
  if (has('Finalist', false)) return isDivision ? 'division-finalist' : 'finalist';
  return has('Winning', true) ? 'division-winner' : has('Finalist', true) ? 'division-finalist' : null;
}

/** Names and places come as event organisers typed them: tidy them for a sponsor-facing page. */
const NAME_FIX: Record<string, string> = { 'Meet TehnoZ (principle name TBA)': 'Meet TehnoZ' };
/** Romanian place names inside event and venue names get the same diacritics as places. */
const fixName = (n: string) => Object.entries({ Braila: 'Brăila', Focsani: 'Focșani', Timisoara: 'Timișoara', Pitesti: 'Pitești', Barlad: 'Bârlad', Botosani: 'Botoșani', Buzau: 'Buzău', Bucuresti: 'București', BUCURESTI: 'București', 'Piatra Neamt': 'Piatra Neamț', 'Sala Polivalenta': 'Sala Polivalentă', 'Colegiul National': 'Colegiul Național', Iasi: 'Iași', Creanga: 'Creangă', festivitati: 'festivități' })
  .reduce((acc, [a, b]) => acc.replace(new RegExp(`\\b${a}\\b`, 'g'), b), NAME_FIX[n] ?? n);
const CITY_FIX: Record<string, string> = {
  'Piatra - Neamț': 'Piatra Neamț', 'Piatra Neamt': 'Piatra Neamț', 'Piatra Neamţ': 'Piatra Neamț', 'Piatra-Neamț': 'Piatra Neamț',
  BRAILA: 'Brăila', FOCSANI: 'Focșani', SUCEAVA: 'Suceava', Iasi: 'Iași',
  Focsani: 'Focșani', Timisoara: 'Timișoara', Pitesti: 'Pitești', Braila: 'Brăila', Barlad: 'Bârlad', Botosani: 'Botoșani', Buzau: 'Buzău', Campina: 'Câmpina', Bucuresti: 'Bucharest',
};
const place = (city: string | null, state: string | null, country: string | null) => {
  const c = city ? (CITY_FIX[city.trim()] ?? city.trim()) : null;
  // County and region codes (VN, 36…) mean nothing to most readers; US states stay (Houston, TX).
  return [c, country === 'USA' ? state : null, country].filter(Boolean).join(', ');
};

/** The place and venue as the Romanian pages write them. Only a city that ends a venue is translated: "School of Bucharest" is a name. */
export const inRomanian = (e: OfficialEvent): OfficialEvent => ({
  ...e,
  place: e.place.replace(/^Bucharest\b/, 'București').replace(/Romania$/, 'România').replace(/Italy$/, 'Italia').replace(/USA$/, 'SUA'),
  venue: e.venue && e.venue.replace(/, Bucharest$/, ', București'),
});

const memo = new Map<number, Promise<OfficialEvent[]>>();

/** Every official event the team played (or is registered for) in one season (its FTC Events year), oldest first. */
export function teamEvents(season: number): Promise<OfficialEvent[]> {
  if (!memo.has(season)) memo.set(season, load(season));
  return memo.get(season)!;
}

async function load(season: number): Promise<OfficialEvent[]> {
  const [list, won, scout] = await Promise.all([
    official<{ events: ApiEvent[] }>(`/${season}/events?teamNumber=${TEAM}`),
    official<{ awards: { eventCode: string; name: string }[] }>(`/${season}/awards/${TEAM}`),
    get<ScoutTeamEvent[]>(`${SCOUT}/teams/${TEAM}/events/${season}`),
  ]);
  if (!list && import.meta.env.PROD) throw new Error(`FTC Events gave no event list for ${season}. The build stops so the live site keeps its events tables.`);
  const out = await Promise.all((list?.events ?? []).map(async (ev): Promise<OfficialEvent & { parent: string | null }> => {
    // For a league meet FTC Events only has the league's running standing, so the meet's own rank comes from FTCScout.
    let rank: number | null, matches: number;
    if (ev.typeName === 'League Meet') {
      const stats = scout?.find((x) => x.eventCode === ev.code)?.stats;
      rank = stats?.rank ?? null; matches = stats?.qualMatchesPlayed ?? 0;
    } else {
      const r = (await official<{ rankings: Ranking[] }>(`/${season}/rankings/${ev.code}?teamNumber=${TEAM}`))?.rankings[0];
      rank = r?.rank ?? null; matches = r?.matchesPlayed ?? 0;
    }
    return {
      code: ev.code,
      name: fixName(ev.name).replace(/\s+-\s+/g, ' – ').replace('FIRST Championship – FIRST Tech Challenge', 'FIRST Championship'),
      start: ev.dateStart.slice(0, 10),
      end: ev.dateEnd.slice(0, 10),
      place: place(ev.city, ev.stateprov, ev.country),
      venue: ev.venue?.trim() && ev.venue.trim() !== 'TBD' ? fixName(ev.venue.trim()).replace(/[,\s]+$/, '') : null,
      remote: ev.remote,
      rank,
      played: matches > 0,
      alliance: allianceOf((won?.awards ?? []).filter((a) => a.eventCode === ev.code).map((a) => a.name), !!ev.divisionCode),
      url: `https://ftc-events.firstinspires.org/${season}/${ev.code}`,
      parent: ev.divisionCode,
    };
  }));
  // A championship appears twice: the umbrella event and the division the team played in. Show one row:
  // the umbrella with the division's rank when the umbrella holds the alliance result, else the division.
  const drop = new Set<string>();
  for (const div of out.filter((e) => e.parent)) {
    const parent = out.find((e) => e.code === div.parent);
    if (!parent) continue;
    if (parent.alliance) { parent.rank ??= div.rank; parent.played ||= div.played; drop.add(div.code); } else drop.add(parent.code);
  }
  return out
    .filter((e) => !drop.has(e.code))
    .map(({ parent: _p, ...e }) => e)
    .sort((x, y) => x.start.localeCompare(y.start));
}
