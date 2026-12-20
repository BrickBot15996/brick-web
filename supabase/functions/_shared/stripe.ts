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
