import { assert, assertEquals } from 'jsr:@std/assert@1';
import { toHex } from './crypto.ts';
import { checkoutForm, donationFromIntent, donationFromSession, intentForm, parseDonate, parseIntent, refundFromCharge, verifyStripeSignature } from './stripe.ts';

const secret = 'whsec_test';
async function sign(body: string, t: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${body}`)));
}
const now = 1_800_000_000;

Deno.test('signature: valid, with an extra stale-scheme signature', async () => {
  const body = '{"a":1}';
  assert(await verifyStripeSignature(body, `t=${now},v1=${await sign(body, now)}`, secret, now));
  assert(await verifyStripeSignature(body, `t=${now},v1=deadbeef,v1=${await sign(body, now)}`, secret, now));
});
Deno.test('signature: tampered body, wrong secret, missing parts are refused', async () => {
  const h = `t=${now},v1=${await sign('{"a":1}', now)}`;
  assert(!(await verifyStripeSignature('{"a":2}', h, secret, now)));
  assert(!(await verifyStripeSignature('{"a":1}', h, 'other', now)));
  assert(!(await verifyStripeSignature('{"a":1}', null, secret, now)));
  assert(!(await verifyStripeSignature('{"a":1}', h, undefined, now)));
  assert(!(await verifyStripeSignature('{"a":1}', `t=${now}`, secret, now)));
});
Deno.test('signature: older than 5 minutes is refused (valid HMAC)', async () => {
  const body = '{}';
  const h = `t=${now - 301},v1=${await sign(body, now - 301)}`;
  assert(!(await verifyStripeSignature(body, h, secret, now)));
  assert(await verifyStripeSignature(body, `t=${now - 299},v1=${await sign(body, now - 299)}`, secret, now));
});
Deno.test('parseDonate validates amount, locale and item', () => {
  const id = '11111111-2222-3333-4444-555555555555';
  assertEquals(parseDonate({ amount_cents: 500, locale: 'ro', item_id: id }), { amountCents: 500, itemId: id, locale: 'ro' });
  for (const b of [{ amount_cents: 149, locale: 'en' }, { amount_cents: 1_000_001, locale: 'en' }, { amount_cents: 5.5, locale: 'en' },
    { amount_cents: '500', locale: 'en' }, { amount_cents: 500, locale: 'fr' }, { amount_cents: 500, locale: 'en', item_id: 'x' }]) {
    assertEquals(typeof parseDonate(b), 'string');
  }
});
Deno.test('checkoutForm earmarks and localises', () => {
  const f = checkoutForm({ amountCents: 4500, itemId: 'i', locale: 'ro' }, 'Motoare', 'https://donate.example/');
  assertEquals(f.get('line_items[0][price_data][product_data][name]'), 'Donație pentru Asociația BrickBot · Motoare');
  assertEquals(f.get('success_url'), 'https://donate.example/ro/multumim?session_id={CHECKOUT_SESSION_ID}');
  assertEquals(f.get('cancel_url'), 'https://donate.example/ro/');
});
Deno.test('donationFromSession: paid only, name trimmed and capped', () => {
  const s = { id: 'cs_1', payment_status: 'paid', amount_total: 1000, currency: 'EUR', metadata: { locale: 'en' },
    custom_fields: [{ key: 'public_name', text: { value: `  ${'x'.repeat(50)} ` } }] };
  const d = donationFromSession(s)!;
  assertEquals(d.donor_name, 'x'.repeat(40));
  assertEquals(d.currency, 'eur');
  assertEquals(d.item_id, null);
  assertEquals(donationFromSession({ ...s, payment_status: 'unpaid' }), null);
  assertEquals(donationFromSession({ ...s, custom_fields: [{ key: 'public_name', text: { value: '  ' } }] })!.donor_name, null);
});
Deno.test('parseIntent: the page language sets the currency and its range', () => {
  const b = { amount: 10000, locale: 'ro', email: 'a@example.test' };
  assertEquals(parseIntent(b), { amount: 10000, currency: 'ron', email: 'a@example.test', locale: 'ro' });
  assertEquals((parseIntent({ ...b, locale: 'en', currency: 'ron' }) as { currency: string }).currency, 'eur');
  for (const x of [{ amount: 999 }, { amount: 5_000_001 }, { amount: 10.5 }, { amount: '10000' }, { email: 'a@b' }, { email: null }, { locale: 'fr' }, { locale: 'en', amount: 199 }]) {
    assertEquals(typeof parseIntent({ ...b, ...x }), 'string');
  }
  assertEquals(intentForm(parseIntent(b) as never).get('currency'), 'ron');
});
Deno.test('donationFromIntent: only our own succeeded payments, RON stored as euro cents', () => {
  const p = { id: 'pi_1', status: 'succeeded', amount_received: 10000, currency: 'ron', metadata: { source: 'website', locale: 'ro' } };
  assertEquals(donationFromIntent(p, 5)!.amount_cents, 2000);
  assertEquals(donationFromIntent({ ...p, currency: 'eur' }, 5)!.amount_cents, 10000);
  assertEquals(donationFromIntent({ ...p, metadata: {} }, 5), null); // a Checkout Session's payment: counted by its own event
  assertEquals(donationFromIntent({ ...p, status: 'processing' }, 5), null);
  assertEquals(donationFromIntent({ ...p, currency: 'usd' }, 5), null);
});
Deno.test('refundFromCharge: what is left of the donation, in euro cents', () => {
  const c = { payment_intent: 'pi_1', amount: 10000, amount_refunded: 10000, currency: 'ron' };
  assertEquals(refundFromCharge(c, 5), { intent: 'pi_1', left: 0 });
  assertEquals(refundFromCharge({ ...c, amount_refunded: 5000 }, 5), { intent: 'pi_1', left: 1000 });
  assertEquals(refundFromCharge({ ...c, amount_refunded: 2500, currency: 'eur' }, 5), { intent: 'pi_1', left: 7500 });
  assertEquals(refundFromCharge({ ...c, amount_refunded: 0 }, 5), null);
  assertEquals(refundFromCharge({ ...c, payment_intent: null }, 5), null);
});
