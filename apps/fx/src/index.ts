const FEED = 'https://curs.bnr.ro/nbrfxrates.xml';

interface Env { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string }

/** Reads `<Cube date="YYYY-MM-DD">` and the EUR `<Rate>` from BNR's XML. Null if the shape is not what we expect. */
export function parseEurRate(xml: string): { rate: number; date: string } | null {
  const date = xml.match(/<Cube date="(\d{4}-\d{2}-\d{2})"/)?.[1];
  const rate = Number(xml.match(/<Rate currency="EUR">([\d.]+)<\/Rate>/)?.[1]);
  return date && Number.isFinite(rate) && rate > 0 ? { rate, date } : null;
}

async function refresh(env: Env): Promise<void> {
  const res = await fetch(FEED, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) return console.error(`BNR answered ${res.status}; keeping the last rate`);
  const parsed = parseEurRate(await res.text());
  if (!parsed) return console.error('BNR feed not understood; keeping the last rate');
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/fx_rates?id=eq.1`, {
    method: 'PATCH',
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ eur_ron: parsed.rate, rate_date: parsed.date, fetched_at: new Date().toISOString() }),
  });
  if (!r.ok) return console.error(`Supabase update failed: ${r.status}`);
  console.log(`EUR/RON ${parsed.rate} (${parsed.date})`);
}

export default {
  async scheduled(_e: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(refresh(env).catch((e) => console.error('fx refresh failed:', e instanceof Error ? e.message : 'error')));
  },
  fetch: () => new Response('Not found', { status: 404 }),
};
