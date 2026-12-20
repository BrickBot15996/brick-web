// Public donation endpoint (docs/backend.md "Donations"): validates, then opens a Stripe Checkout Session and returns its URL.
import { adminClient } from '../_shared/guard.ts';
import { checkoutForm, parseDonate } from '../_shared/stripe.ts';

const TIMEOUT_MS = 15_000;
const LOCAL_ORIGIN = 'http://127.0.0.1:4323';

function reply(origin: string | null, status: number, body: unknown, cors: boolean): Response {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (cors && origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Headers'] = 'authorization, apikey, content-type, x-client-info';
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Max-Age'] = '600';
  }
  return new Response(body === null ? null : JSON.stringify(body), { status, headers });
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const donateUrl = Deno.env.get('DONATE_URL')?.trim().replace(/\/+$/, '');
  const allowed = [LOCAL_ORIGIN, ...(donateUrl ? [donateUrl] : [])];
  const cors = !!origin && allowed.includes(origin);
  const fail = (status: number, code: string, message: string) => reply(origin, status, { error: { code, message } }, cors);

  if (origin && !cors) return fail(403, 'forbidden', 'This origin isn’t allowed.');
  if (req.method === 'OPTIONS') return reply(origin, 204, null, cors);
  if (req.method !== 'POST') return fail(405, 'method-not-allowed', 'Use POST.');

  try {
    let body: Record<string, unknown>;
    try {
      const raw = await req.text();
      if (raw.length > 2_000) return fail(413, 'too-large', 'The request is too large.');
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('shape');
      body = parsed;
    } catch {
      return fail(400, 'bad-request', 'The request body must be a JSON object.');
    }
    const input = parseDonate(body);
    if (typeof input === 'string') return fail(400, 'bad-request', input);

    const key = Deno.env.get('STRIPE_SECRET_KEY');
    if (!key || !donateUrl) {
      console.error('donate: STRIPE_SECRET_KEY or DONATE_URL is not set');
      return fail(500, 'server-error', 'Donations aren’t available right now. Please try again later.');
    }

    let itemName: string | null = null;
    if (input.itemId) {
      const { data, error } = await adminClient().from('funding_items')
        .select('name').eq('id', input.itemId).eq('published', true).eq('status', 'open').maybeSingle();
      if (error) throw new Error('item lookup failed');
      if (!data) return fail(400, 'bad-request', 'This item can’t receive donations.');
      const name = data.name as Record<string, string>;
      itemName = name[input.locale] || name.en || null;
    }

    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: checkoutForm(input, itemName, donateUrl),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const session = await res.json().catch(() => null);
    if (!res.ok || typeof session?.url !== 'string') {
      console.error(`donate: stripe answered ${res.status}`); // never the body: it can echo request fields
      return fail(502, 'checkout-failed', 'We couldn’t start the payment. Please try again in a moment.');
    }
    return reply(origin, 200, { url: session.url }, cors);
  } catch (e) {
    console.error('donate: unhandled', e instanceof Error ? e.name : 'unknown');
    return fail(500, 'server-error', 'Something went wrong on our side. Try again in a moment.');
  }
});
