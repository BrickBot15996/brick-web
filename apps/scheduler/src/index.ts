// Cron-only Worker (CLAUDE.md §7). Each run starts a website build, which publishes scheduled posts and refreshes the
// FTC Events results, and reads one row from Supabase, whose free projects pause after 7 days without activity.
const TIMEOUT_MS = 10_000;

export interface Env { DEPLOY_HOOK_WEBSITE: string; SUPABASE_URL: string; SUPABASE_ANON_KEY: string }

async function call(name: string, url: string, init?: RequestInit): Promise<void> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    // The original error can quote the address, and the deploy hook's address is a secret.
    throw new Error(`${name}: missing address, unreachable or timed out`);
  }
  await res.body?.cancel();
  if (!res.ok) throw new Error(`${name}: answered ${res.status}`);
  console.log(`${name}: ok`);
}

/** Runs both jobs even if one fails, then throws so that the failed run is reported as an error. */
export async function run(env: Env): Promise<void> {
  const results = await Promise.allSettled([
    call('website build', env.DEPLOY_HOOK_WEBSITE, { method: 'POST' }),
    call('supabase ping', `${env.SUPABASE_URL}/rest/v1/site_settings?select=id&limit=1`, { headers: { apikey: env.SUPABASE_ANON_KEY } }),
  ]);
  const failed = results.flatMap((r) => (r.status === 'rejected' ? [(r.reason as Error).message] : []));
  if (failed.length) throw new Error(failed.join('; '));
}

export default {
  scheduled: (_e: ScheduledController, env: Env) => run(env),
  // No public API: the cron is the only entry point.
  fetch: () => new Response('Not found', { status: 404 }),
};
