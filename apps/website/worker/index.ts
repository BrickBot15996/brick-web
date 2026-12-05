/**
 * The website's only Worker code (CLAUDE.md §3 "Languages and URLs"). It runs for "/" alone
 * (`assets.run_worker_first` in wrangler.jsonc); every other path is served straight from the static assets,
 * so it costs one Worker request per visit to the bare domain and nothing else.
 *
 * "/" redirects to /ro/ when the browser's Accept-Language ranks Romanian above English, otherwise to /en/
 * (also when the header is missing, as it is for most crawlers, matching hreflang x-default). No cookies.
 */

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

type Locale = 'en' | 'ro';

/** Picks the locale from an Accept-Language header: highest q wins, ties go to the one listed first. */
export function pickLocale(header: string | null): Locale {
  if (!header) return 'en';
  let best: { locale: Locale; q: number; i: number } | null = null;
  header.split(',').forEach((part, i) => {
    const [tag, ...params] = part.trim().toLowerCase().split(';');
    const primary = tag.trim().split('-')[0];
    if (primary !== 'en' && primary !== 'ro') return;
    const qParam = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
    const q = qParam ? Number(qParam.slice(2)) : 1;
    if (!Number.isFinite(q) || q <= 0) return;
    if (!best || q > best.q) best = { locale: primary, q, i };
  });
  return (best as { locale: Locale } | null)?.locale ?? 'en';
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== '/') return env.ASSETS.fetch(request);
    const target = new URL(`/${pickLocale(request.headers.get('Accept-Language'))}/`, url);
    target.search = url.search;   // keep ?utm_… and similar
    return new Response(null, {
      status: 302,
      headers: {
        Location: target.href,
        // the answer depends on the header, so no shared cache may store one visitor's redirect for another
        Vary: 'Accept-Language',
        'Cache-Control': 'private, no-store',
      },
    });
  },
};
