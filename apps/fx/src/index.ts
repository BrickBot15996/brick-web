// Cron-only Worker: once an hour it copies the National Bank of Romania's EUR→RON rate into Supabase (fx_rates, one
// row), which the donation site reads for its Romanian prices. On any failure it logs and leaves the last rate in place.
const FEED = 'https://curs.bnr.ro/nbrfxrates.xml';
/** A rate outside this band is a garbled feed, not a real EUR/RON rate: it is never written. */
const PLAUSIBLE = { min: 3, max: 10 };
const TIMEOUT_MS = 10_000;

interface Env { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string }

/** Reads `<Cube date="YYYY-MM-DD">` and the EUR `<Rate>` from BNR's XML. Null if the shape or the value is not plausible. */
export function parseEurRate(xml: string): { rate: number; date: string } | null {
  const date = xml.match(/<Cube date="(\d{4}-\d{2}-\d{2})"/)?.[1];
  const rate = Number(xml.match(/<Rate currency="EUR">([\d.]+)<\/Rate>/)?.[1]);
  return date && Number.isFinite(rate) && rate >= PLAUSIBLE.min && rate <= PLAUSIBLE.max ? { rate, date } : null;
}

async function refresh(env: Env): Promise<void> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return console.error('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set');
  const res = await fetch(FEED, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) return console.error(`BNR answered ${res.status}; keeping the last rate`);
  const parsed = parseEurRate(await res.text());
  if (!parsed) return console.error('BNR feed not understood or rate implausible; keeping the last rate');
  const url = `${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/fx_rates?id=eq.1`;
  const r = await fetch(url, {
    method: 'PATCH',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json', Prefer: 'return=representation',
    },
    body: JSON.stringify({ eur_ron: parsed.rate, rate_date: parsed.date, fetched_at: new Date().toISOString() }),
  });
  if (!r.ok) return console.error(`Supabase update failed: ${r.status}`);
  // PATCH answers 200 even when no row matched: the row must exist (the migration seeds it).
  const rows = await r.json().catch(() => []);
  if (!Array.isArray(rows) || rows.length !== 1) return console.error('Supabase update matched no row (fx_rates id = 1 missing)');
  console.log(`EUR/RON ${parsed.rate} (${parsed.date})`);
}

export default {
  async scheduled(_e: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(refresh(env).catch((e) => console.error('fx refresh failed:', e instanceof Error ? e.message : 'error')));
  },
  // No public API: the cron is the only entry point.
  fetch: () => new Response('Not found', { status: 404 }),
};
