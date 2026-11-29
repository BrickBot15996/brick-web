// Public contact form endpoint (CLAUDE.md §3.9, docs/backend.md "contact"). Checks the origin, validates, verifies Turnstile
// and sends one email through Resend. Nothing is stored. Errors use the shared shape { error: { code, message } }.
import {
  buildContactMail, clientIp, contactOrigins, MAX_BODY_BYTES, originAllowed, parseContact, type ContactInput,
} from '../_shared/contact.ts';

const TURNSTILE_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TIMEOUT_MS = 10_000;

function reply(origin: string | null, status: number, body: unknown, allowOrigin = false): Response {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (allowOrigin && origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Headers'] = 'content-type';
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Max-Age'] = '600';
  }
  return new Response(body === null ? null : JSON.stringify(body), { status, headers });
}

const fail = (origin: string | null, status: number, code: string, message: string) =>
  reply(origin, status, { error: { code, message } }, true);

async function turnstileOk(token: string, ip: string | null): Promise<boolean> {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY');
  if (!secret) {
    console.error('contact: TURNSTILE_SECRET_KEY is not set');
    return false;
  }
  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set('remoteip', ip);
  try {
    const res = await fetch(TURNSTILE_URL, { method: 'POST', body: form, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) {
      await res.body?.cancel();
      console.error(`contact: turnstile answered ${res.status}`);
      return false;
    }
    const data = await res.json();
    return data?.success === true;
  } catch {
    console.error('contact: turnstile unreachable');
    return false;
  }
}

async function sendContact(c: ContactInput): Promise<boolean> {
  const key = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('CONTACT_FROM_EMAIL');
  if (!key || !from) {
    console.error('contact: RESEND_API_KEY or CONTACT_FROM_EMAIL is not set');
    return false;
  }
  const mail = buildContactMail(c);
  const payload: Record<string, unknown> = {
    from,
    to: [Deno.env.get('CONTACT_TO_EMAIL')?.trim() || 'contact@brickbot.ro'],
    reply_to: mail.replyTo,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  };
  if (mail.cc.length) payload.cc = mail.cc;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await res.body?.cancel();
    if (!res.ok) console.error(`contact: resend answered ${res.status}`);
    return res.ok;
  } catch {
    console.error('contact: resend unreachable');
    return false;
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const allowed = contactOrigins(Deno.env.get('SITE_URL'), Deno.env.get('CONTACT_ORIGINS'));
  if (!originAllowed(origin, allowed)) return reply(origin, 403, { error: { code: 'forbidden', message: 'This origin isn’t allowed.' } });
  if (req.method === 'OPTIONS') return reply(origin, 204, null, true);
  if (req.method !== 'POST') return fail(origin, 405, 'method-not-allowed', 'Use POST.');

  try {
    const declared = Number(req.headers.get('content-length') ?? 0);
    if (declared > MAX_BODY_BYTES) return fail(origin, 413, 'too-large', 'The message is too long.');
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return fail(origin, 413, 'too-large', 'The message is too long.');
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return fail(origin, 400, 'bad-request', 'The request body must be JSON.'); }

    const parsed = parseContact(body);
    if (!parsed.ok) return fail(origin, 400, 'bad-request', parsed.error);
    const c = parsed.value;

    if (!c.token || !(await turnstileOk(c.token, clientIp(req.headers)))) {
      return fail(origin, 403, 'turnstile-failed', 'The human check failed. Reload the page and try again.');
    }
    if (!(await sendContact(c))) return fail(origin, 502, 'send-failed', 'We couldn’t send your message. Please email us directly.');
    return reply(origin, 200, { ok: true }, true);
  } catch (e) {
    console.error('contact: unhandled', e instanceof Error ? e.name : 'unknown');
    return fail(origin, 500, 'server-error', 'Something went wrong on our side. Try again in a moment.');
  }
});
