// Stripe webhook (docs/backend.md "Donations"): verifies the signature, records paid Checkout Sessions (donation site) and pop-up payments (website) as donations.
import { adminClient } from '../_shared/guard.ts';
import { donationFromIntent, donationFromSession, verifyStripeSignature } from '../_shared/stripe.ts';

const EVENTS = new Set(['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'payment_intent.succeeded']);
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
    let row;
    if (event.type === 'payment_intent.succeeded') {
      const { data: fx, error: fxError } = await db.from('fx_rates').select('eur_ron').eq('id', 1).single();
      if (fxError || !(Number(fx?.eur_ron) > 0)) {
        console.error('stripe-webhook: no exchange rate');
        return plain(500, 'retry');
      }
      row = donationFromIntent(paid, Number(fx.eur_ron));
    } else row = donationFromSession(paid);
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
