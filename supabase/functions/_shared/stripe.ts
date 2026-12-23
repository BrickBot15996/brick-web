// Stripe without the SDK: webhook signature check, Checkout Session form, donation row from a session.
import { safeEqual, toHex } from './crypto.ts';

const enc = new TextEncoder();
export const SIGNATURE_TOLERANCE_SEC = 300;

/** Stripe-Signature is `t=<unix>,v1=<hex>[,v1=<hex>…]`; v1 = HMAC-SHA256(secret, `${t}.${rawBody}`). */
export async function verifyStripeSignature(
  rawBody: string, header: string | null, secret: string | undefined, nowSec = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  if (!secret || !header) return false;
  let t = '';
  const sigs: string[] = [];
  for (const part of header.split(',')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k === 't') t = v;
    else if (k === 'v1') sigs.push(v);
  }
  if (!/^\d+$/.test(t) || sigs.length === 0) return false;
  if (Math.abs(nowSec - Number(t)) > SIGNATURE_TOLERANCE_SEC) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = toHex(await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${rawBody}`)));
  // Compare against every v1 without stopping early.
  return sigs.reduce((ok, s) => safeEqual(expected, s) || ok, false);
}

// 1.50 EUR: the site asks for at least 2 EUR on English pages and 10 RON (about 1.87 EUR) on Romanian ones.
export const MIN_CENTS = 150;
export const MAX_CENTS = 1_000_000;
export type Locale = 'en' | 'ro';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);

export interface DonateInput { amountCents: number; itemId: string | null; locale: Locale }

export function parseDonate(body: Record<string, unknown>): DonateInput | string {
  const a = body.amount_cents;
  if (typeof a !== 'number' || !Number.isInteger(a) || a < MIN_CENTS || a > MAX_CENTS) {
    return 'The amount must be between 2 and 10,000 euro.';
  }
  if (body.locale !== 'en' && body.locale !== 'ro') return 'Unknown language.';
  if (body.item_id != null && !isUuid(body.item_id)) return 'Unknown item.';
  return { amountCents: a, itemId: (body.item_id as string | null | undefined) ?? null, locale: body.locale };
}

/** The website's pop-up pays in the page's currency: RON on Romanian pages, EUR on English ones. Minor units (cents, bani). */
export interface IntentInput { amount: number; currency: 'eur' | 'ron'; email: string; locale: Locale }
const RANGE = { eur: [200, 1_000_000], ron: [1_000, 5_000_000] } as const;

export function parseIntent(body: Record<string, unknown>): IntentInput | string {
  const { amount, locale, email } = body;
  if (locale !== 'en' && locale !== 'ro') return 'Unknown language.';
  const currency = locale === 'ro' ? 'ron' : 'eur';
  const [min, max] = RANGE[currency];
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount < min || amount > max) return 'The amount is out of range.';
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address.';
  return { amount, currency, email, locale };
}

/** Form body for POST /v1/payment_intents. Cards only, which includes Apple Pay and Google Pay. */
export const intentForm = (i: IntentInput): URLSearchParams => new URLSearchParams({
  amount: String(i.amount), currency: i.currency, 'payment_method_types[0]': 'card', receipt_email: i.email,
  description: COPY[i.locale].product, 'metadata[source]': 'website', 'metadata[locale]': i.locale,
});

const COPY = {
  en: { product: 'Donation to Asociația BrickBot', field: 'Name to show on the site (optional)', thanks: 'thank-you' },
  ro: { product: 'Donație pentru Asociația BrickBot', field: 'Numele afișat pe site (opțional)', thanks: 'multumim' },
} as const;

/** Form body for POST /v1/checkout/sessions. `itemName` is the earmarked item's name in the donor's language. */
export function checkoutForm(i: DonateInput, itemName: string | null, donateUrl: string): URLSearchParams {
  const c = COPY[i.locale];
  const base = donateUrl.replace(/\/+$/, '');
  const f = new URLSearchParams({
    mode: 'payment',
    submit_type: 'donate',
    locale: i.locale,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][unit_amount]': String(i.amountCents),
    'line_items[0][price_data][product_data][name]': itemName ? `${c.product} · ${itemName}` : c.product,
    'custom_fields[0][key]': 'public_name',
    'custom_fields[0][type]': 'text',
    'custom_fields[0][optional]': 'true',
    'custom_fields[0][label][type]': 'custom',
    'custom_fields[0][label][custom]': c.field,
    'custom_fields[0][text][maximum_length]': '40',
    'metadata[locale]': i.locale,
    success_url: `${base}/${i.locale}/${c.thanks}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/${i.locale}/`,
  });
  if (i.itemId) f.set('metadata[item_id]', i.itemId);
  return f;
}

export interface DonationRow {
  stripe_session_id: string; amount_cents: number; currency: string;
  item_id: string | null; donor_name: string | null; locale: string | null;
}

/** The donation a paid Checkout Session stands for, or null when it isn't one (unpaid, malformed). */
export function donationFromSession(s: Record<string, any>): DonationRow | null {
  if (s?.payment_status !== 'paid' || typeof s.id !== 'string') return null;
  const amount = s.amount_total;
  if (!Number.isInteger(amount) || amount <= 0) return null;
  const raw = s.custom_fields?.find?.((f: any) => f?.key === 'public_name')?.text?.value;
  const name = typeof raw === 'string' ? raw.trim().slice(0, 40) : '';
  const meta = s.metadata ?? {};
  return {
    stripe_session_id: s.id,
    amount_cents: amount,
    currency: typeof s.currency === 'string' ? s.currency.toLowerCase() : 'eur',
    item_id: isUuid(meta.item_id) ? meta.item_id : null,
    donor_name: name || null,
    locale: meta.locale === 'en' || meta.locale === 'ro' ? meta.locale : null,
  };
}

/**
 * The donation a succeeded pop-up payment stands for, or null. Checkout Sessions raise payment_intent.succeeded too, without
 * our `source`: they are recorded by their own event. The season total adds up euro cents, so RON is converted here at the
 * stored BNR rate; the amount really charged stays in Stripe, under the payment's id.
 */
export function donationFromIntent(p: Record<string, any>, eurRon: number): DonationRow | null {
  if (p?.status !== 'succeeded' || p.metadata?.source !== 'website' || typeof p.id !== 'string') return null;
  const paid = p.amount_received;
  if (!Number.isInteger(paid) || paid <= 0 || (p.currency !== 'eur' && p.currency !== 'ron')) return null;
  const { locale } = p.metadata;
  return {
    stripe_session_id: p.id,
    amount_cents: p.currency === 'ron' ? Math.max(1, Math.round(paid / eurRon)) : paid,
    currency: 'eur', item_id: null, donor_name: null,
    locale: locale === 'en' || locale === 'ro' ? locale : null,
  };
}

/**
 * What is left of a donation after a refund (0 = all of it went back), from the refunded Charge. The charge carries running
 * totals, so a repeated event gives the same answer. shortcut: a part-refunded RON donation is converted again at today's
 * rate, so its euro value can move by a few cents; store the paid RON amount if that ever matters.
 */
export function refundFromCharge(c: Record<string, any>, eurRon: number): { intent: string; left: number } | null {
  if (typeof c?.payment_intent !== 'string' || !Number.isInteger(c.amount) || !Number.isInteger(c.amount_refunded) || c.amount_refunded <= 0) return null;
  const left = c.amount - c.amount_refunded;
  if (left <= 0) return { intent: c.payment_intent, left: 0 };
  if (c.currency !== 'eur' && c.currency !== 'ron') return null;
  return { intent: c.payment_intent, left: c.currency === 'ron' ? Math.max(1, Math.round(left / eurRon)) : left };
}
