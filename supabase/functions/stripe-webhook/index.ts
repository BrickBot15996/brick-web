// Stripe webhook (docs/backend.md "Donations"): verifies the signature, records paid Checkout Sessions (donation site) and pop-up payments (website) as donations, and takes refunds back out.
import { adminClient } from '../_shared/guard.ts';
import { donationFromIntent, donationFromSession, refundFromCharge, verifyStripeSignature } from '../_shared/stripe.ts';

const EVENTS = new Set(['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'payment_intent.succeeded', 'charge.refunded']);

/** The key a payment's donation is stored under: its own id (website) or its Checkout Session's (donation site). */
async function donationKeys(intent: string): Promise<string[]> {
  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions?payment_intent=${encodeURIComponent(intent)}`, {
    headers: { Authorization: `Bearer ${Deno.env.get('STRIPE_SECRET_KEY')}` }, signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error('stripe');
  return [intent, ...(await res.json()).data.map((x: { id: string }) => x.id)];
}
const plain = (status: number, text: string) => new Response(text, { status, headers: { 'Cache-Control': 'no-store' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return plain(405, 'Use POST.');
  const raw = await req.text();
  if (!(await verifyStripeSignature(raw, req.headers.get('stripe-signature'), Deno.env.get('STRIPE_WEBHOOK_SECRET')))) {
    return plain(400, 'Bad signature.');
  }
  try {
    const event = JSON.parse(raw);
    if (!EVENTS.has(event?.type)) return plain(200, 'ignored');
    const db = adminClient();
    const paid = event.data?.object;
    let eurRon = 0;
    if (event.type === 'payment_intent.succeeded' || event.type === 'charge.refunded') {
      const { data: fx, error: fxError } = await db.from('fx_rates').select('eur_ron').eq('id', 1).single();
      if (fxError || !(Number(fx?.eur_ron) > 0)) {
        console.error('stripe-webhook: no exchange rate');
        return plain(500, 'retry');
      }
      eurRon = Number(fx.eur_ron);
    }
    if (event.type === 'charge.refunded') {
      const refund = refundFromCharge(paid, eurRon);
      if (!refund) return plain(200, 'ignored');
      try {
        const keys = await donationKeys(refund.intent);
        const { error } = refund.left === 0
          ? await db.from('donations').delete().in('stripe_session_id', keys)
          // Only ever lowers it: events can arrive out of order.
          : await db.from('donations').update({ amount_cents: refund.left }).in('stripe_session_id', keys).gt('amount_cents', refund.left);
        if (!error) return plain(200, 'ok');
        console.error('stripe-webhook: refund not saved', error.code);
      } catch {
        console.error('stripe-webhook: could not look up the refunded payment');
      }
      return plain(500, 'retry');
    }
    const row = event.type === 'payment_intent.succeeded' ? donationFromIntent(paid, eurRon) : donationFromSession(paid);
    if (!row) return plain(200, 'ignored'); // e.g. an async payment that is still unpaid: a later event brings it

    // Idempotent: a retried event changes nothing.
    let { error } = await db.from('donations').upsert(row, { onConflict: 'stripe_session_id', ignoreDuplicates: true });
    if (error?.code === '23503') {
      // The earmarked item was deleted in the meantime: keep the money as an un-earmarked donation.
      ({ error } = await db.from('donations').upsert({ ...row, item_id: null }, { onConflict: 'stripe_session_id', ignoreDuplicates: true }));
    }
    if (error) {
      console.error('stripe-webhook: insert failed', error.code);
      return plain(500, 'retry'); // Stripe retries
    }
    return plain(200, 'ok');
  } catch {
    console.error('stripe-webhook: bad payload');
    return plain(400, 'Bad payload.');
  }
});
