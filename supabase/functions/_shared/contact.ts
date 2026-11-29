// Pure helpers of the public `contact` function (CLAUDE.md §3.9): input validation, department CCs, origin allowlist,
// HTML escaping and the message itself. Nothing here touches the network or the environment.

export const DEPARTMENTS = ['general', 'pr', 'design', 'engineering', 'programming', 'sponsorships'] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const DEPARTMENT_LABEL: Record<Department, string> = {
  general: 'General',
  pr: 'PR',
  design: 'Design',
  engineering: 'Engineering',
  programming: 'Programming',
  sponsorships: 'Sponsorships',
};

const CC: Record<Department, string | null> = {
  general: null,
  pr: 'pr@brickbot.ro',
  design: 'design@brickbot.ro',
  engineering: 'engineering@brickbot.ro',
  programming: 'programming@brickbot.ro',
  sponsorships: 'sponsorships@brickbot.ro',
};

/** The CC list for a department (empty for General). */
export const ccFor = (d: Department): string[] => (CC[d] ? [CC[d]!] : []);

export const MAX_BODY_BYTES = 20 * 1024;
export const LIMITS = { name: 120, email: 200, subject: 160, message: 5000 } as const;

export interface ContactInput { name: string; email: string; department: Department; subject: string; message: string; token: string }
export type Parsed = { ok: true; value: ContactInput } | { ok: false; error: string };

const EMAIL_RE = /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\]{2,}$/;
const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();

/** Validates the JSON body. Name, email and subject lose CR/LF (header injection); the message keeps its line breaks. */
export function parseContact(body: unknown): Parsed {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'The request body must be a JSON object.' };
  const b = body as Record<string, unknown>;
  const str = (k: string) => (typeof b[k] === 'string' ? (b[k] as string) : null);
  const name = str('name'), email = str('email'), subject = str('subject'), message = str('message'), department = str('department');
  // The widget's field name is `cf-turnstile-response`; the form also sends it as `token`.
  const token = str('token') ?? str('cf-turnstile-response');
  if (name === null || email === null || subject === null || message === null || department === null) {
    return { ok: false, error: 'Every field is required.' };
  }
  const v = { name: oneLine(name), email: oneLine(email), subject: oneLine(subject), message: message.trim(), token: (token ?? '').trim() };
  if (!v.name || !v.email || !v.subject || !v.message) return { ok: false, error: 'Every field is required.' };
  if (v.name.length > LIMITS.name) return { ok: false, error: 'The name is too long.' };
  if (v.email.length > LIMITS.email || !EMAIL_RE.test(v.email)) return { ok: false, error: 'That email address doesn’t look right.' };
  if (v.subject.length > LIMITS.subject) return { ok: false, error: 'The subject is too long.' };
  if (v.message.length > LIMITS.message) return { ok: false, error: 'The message is too long.' };
  if (!(DEPARTMENTS as readonly string[]).includes(department)) return { ok: false, error: 'Unknown department.' };
  return { ok: true, value: { ...v, department: department as Department } };
}

const DEFAULT_ORIGINS = ['https://brickbot.ro', 'https://dev.brickbot.ro', 'http://localhost:4321', 'http://127.0.0.1:4321'];

const toOrigin = (s: string): string | null => {
  try {
    const u = new URL(s.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.origin : null;
  } catch {
    return null;
  }
};

/** The explicit allowlist: the built-in website origins, SITE_URL's origin and the comma-separated CONTACT_ORIGINS. */
export function contactOrigins(siteUrl?: string | null, extra?: string | null): string[] {
  const out = new Set(DEFAULT_ORIGINS);
  const site = siteUrl ? toOrigin(siteUrl) : null;
  if (site) out.add(site);
  for (const part of (extra ?? '').split(',')) {
    const o = part.trim() ? toOrigin(part) : null;
    if (o) out.add(o);
  }
  return [...out];
}

/** A request without an Origin header (curl, server to server) is not a browser form post and is refused too. */
export const originAllowed = (origin: string | null, allowed: string[]): boolean => !!origin && allowed.includes(origin);

export const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** First entry of cf-connecting-ip, else of x-forwarded-for. */
export function clientIp(headers: Headers): string | null {
  const raw = headers.get('cf-connecting-ip') ?? headers.get('x-forwarded-for');
  const first = raw?.split(',')[0]?.trim();
  return first || null;
}

export interface ContactMail { subject: string; text: string; html: string; cc: string[]; replyTo: string }

export function buildContactMail(c: ContactInput): ContactMail {
  const label = DEPARTMENT_LABEL[c.department];
  const text = `Name: ${c.name}\nEmail: ${c.email}\nDepartment: ${label}\nSubject: ${c.subject}\n\n${c.message}\n\n--\nSent from the brickbot.ro contact form. Reply to this email to answer ${c.name}.\n`;
  const row = (k: string, v: string) => `<tr><td style="padding:2px 12px 2px 0;color:#666;">${k}</td><td>${escapeHtml(v)}</td></tr>`;
  const html = `<!doctype html><html><body style="font-family:Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;color:#111;">
<table role="presentation" cellpadding="0" cellspacing="0">${row('Name', c.name)}${row('Email', c.email)}${row('Department', label)}${row('Subject', c.subject)}</table>
<p style="white-space:pre-wrap;margin:16px 0;">${escapeHtml(c.message)}</p>
<p style="color:#888;font-size:13px;">Sent from the brickbot.ro contact form. Reply to this email to answer ${escapeHtml(c.name)}.</p>
</body></html>`;
  return { subject: `[Website · ${label}] ${c.subject}`, text, html, cc: ccFor(c.department), replyTo: c.email };
}
