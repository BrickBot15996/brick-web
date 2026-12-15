// Sending mail through the Resend HTTP API. EMAIL_MODE=log prints the message instead (local development only).
import { HttpError } from './http.ts';

export interface Mail { to: string; subject: string; html: string; text: string; /** Only printed in log mode. */ debug?: string }

export async function sendMail(mail: Mail): Promise<void> {
  if (Deno.env.get('EMAIL_MODE') === 'log') {
    console.log(`[email:log] to=${mail.to} subject="${mail.subject}" ${mail.debug ?? ''}`.trim());
    return;
  }
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) {
    console.error('RESEND_API_KEY is not set');
    throw new HttpError(502, 'send-failed', 'We couldn’t send the email. Try again in a moment.');
  }
  let res: Response;
  try {
    res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('EMAIL_FROM') || 'BrickBot <noreply@brickbot.ro>',
        to: [mail.to],
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      }),
    });
  } catch {
    console.error('resend: network error');
    throw new HttpError(502, 'send-failed', 'We couldn’t send the email. Try again in a moment.');
  }
  if (!res.ok) {
    console.error(`resend: HTTP ${res.status}`);
    throw new HttpError(502, 'send-failed', 'We couldn’t send the email. Try again in a moment.');
  }
}

const FONT = "'Anek Latin','Segoe UI',Helvetica,Arial,sans-serif";
const LOGO_URL = 'https://cdn-next.brickbot.ro/brand/email-lockup.png'; // brand/email-lockup.png in docs/cdn-manifest.md; 410×100 PNG shown at 205×50

const para = (html: string, color = '#bdb9ad', size = 16, pad = 24) =>
  `<tr><td style="font-family:${FONT};font-size:${size}px;line-height:1.55;color:${color};padding-bottom:${pad}px;">${html}</td></tr>`;

/** A bulletproof button: a padded link in a yellow cell. Radius 4px = max(16px panel radius - 28px panel padding, 4px). */
export function emailButton(href: string, label: string): string {
  return `<tr><td style="padding-bottom:28px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#FFEC17" style="background-color:#FFEC17;border-radius:4px;"><a href="${href}" style="display:inline-block;padding:15px 28px;font-family:${FONT};font-size:17px;line-height:1.2;font-weight:800;color:#000000;text-decoration:none;border-radius:4px;">${label}</a></td></tr></table></td></tr>`;
}

/** The sign-in code box. Same 4px inner radius. */
export function emailCode(code: string): string {
  return `<tr><td style="padding-bottom:28px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#000000" style="background-color:#000000;border:1px solid #3a3933;border-radius:4px;padding:22px 12px 22px 18px;font-family:${FONT};font-size:38px;line-height:1;font-weight:800;letter-spacing:0.16em;color:#FFEC17;">${code}</td></tr></table></td></tr>`;
}

/** The copy-paste fallback under a button. */
export function emailFallback(url: string): string {
  return `<tr><td style="border-top:1px solid #2a2923;padding-top:20px;font-family:${FONT};font-size:13px;line-height:1.5;color:#8e8b81;">If the button doesn’t work, copy this address into your browser:<br><span style="color:#bdb9ad;word-break:break-all;">${url}</span></td></tr>`;
}

/** The shared frame of every BrickBot email: lockup, yellow accent rule, one dark panel, footer. All styles inline. */
export function emailShell(o: { title: string; preheader: string; eyebrow: string; headline: string; intro: string; action: string; fine: string; extra?: string; why: string }): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<title>${o.title}</title></head>
<body bgcolor="#000000" style="margin:0;padding:0;background-color:#000000;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:#000000;">${o.preheader}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="background-color:#000000;"><tr><td align="center" style="padding:32px 16px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td style="padding:0 4px 20px;"><img src="${LOGO_URL}" width="205" height="50" alt="BrickBot" style="display:block;border:0;outline:none;width:205px;max-width:100%;height:auto;font-family:${FONT};font-size:24px;line-height:50px;font-weight:800;letter-spacing:0.12em;color:#FFEC17;"></td></tr>
<tr><td style="padding:0 0 20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="56" height="3" bgcolor="#FFEC17" style="width:56px;height:3px;background-color:#FFEC17;font-size:0;line-height:0;">&nbsp;</td><td height="1" bgcolor="#2a2923" style="height:1px;background-color:#2a2923;font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0d0d0b" style="background-color:#0d0d0b;border:1px solid #2a2923;border-radius:16px;border-collapse:separate;"><tr><td style="padding:32px 28px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td style="padding-bottom:18px;"><span style="display:inline-block;background-color:#6b0a22;border:1px solid #a31a40;border-radius:999px;padding:5px 12px;font-family:${FONT};font-size:12px;line-height:1.2;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#ffd9e0;">${o.eyebrow}</span></td></tr>
<tr><td style="font-family:${FONT};font-size:30px;line-height:1.12;font-weight:800;color:#f4f1e8;padding-bottom:14px;">${o.headline}</td></tr>
${para(o.intro, '#bdb9ad', 16, 26)}
${o.action}
${para(o.fine, '#8e8b81', 14, o.extra ? 22 : 0)}
${o.extra ?? ''}
</table>
</td></tr></table></td></tr>
<tr><td style="padding:24px 4px 0;font-family:${FONT};font-size:13px;line-height:1.6;color:#8e8b81;"><strong style="color:#bdb9ad;">BrickBot · FTC Team #15996</strong><br>Asociația BrickBot · Focșani, Romania · <a href="https://brickbot.ro" style="color:#bdb9ad;text-decoration:underline;">brickbot.ro</a><br><span style="color:#8e8b81;">${o.why}</span></td></tr>
</table></td></tr></table></body></html>`;
}

const TEMPLATE_WHY = { invite: 'You got this email because someone on the BrickBot team invited this address.', recovery: 'You got this email because a password reset was requested for this address.' };

/** The Supabase Auth Go templates (supabase/templates/*.html) are generated from this file: `{{ … }}` is Go template syntax, kept verbatim. */
export function authTemplate(kind: 'invite' | 'recovery'): string {
  if (kind === 'invite') return inviteHtml('{{ .SiteURL }}/invite?token={{ .TokenHash }}', 'The link works once and expires after a while.');
  const url = '{{ .SiteURL }}/reset?token={{ .TokenHash }}';
  return emailShell({
    title: 'Reset your BrickBot password', preheader: 'Choose a new password. The link expires in 1 hour.',
    eyebrow: 'Password reset', headline: 'Reset your password',
    intro: 'Someone asked to reset the password of this BrickBot account. Use the button to choose a new one.',
    action: emailButton(url, 'Choose a new password'),
    fine: 'The link works once and expires in 1 hour. If you didn’t ask for this, ignore this email and your password stays as it is.',
    extra: emailFallback(url), why: TEMPLATE_WHY.recovery,
  });
}

const inviteHtml = (url: string, lasts: string) => emailShell({
  title: 'You’re invited to BrickBot', preheader: 'Choose a password to create your BrickBot account.',
  eyebrow: 'Invitation', headline: 'You’re invited to BrickBot',
  intro: 'You can now use BrickBot’s team tools. Choose a password to create your account.',
  action: emailButton(url, 'Create your account'),
  fine: `${lasts} If you weren’t expecting this, ignore this email and nothing happens.`,
  extra: emailFallback(url), why: TEMPLATE_WHY.invite,
});

/** The invite admin-users sends itself (its link has no time limit and works until it is first opened). */
export function inviteMail(to: string, url: string): Mail {
  const lasts = 'The link doesn’t expire, but it works only once: open it when you’re ready to choose your password.';
  const text = `You're invited to BrickBot.\n\nYou can now use BrickBot's team tools. Choose a password to create your account:\n${url}\n\n${lasts}\nIf you weren't expecting this, ignore this email and nothing happens.\n`;
  return { to, subject: 'You’re invited to BrickBot', html: inviteHtml(url, lasts), text, debug: `url=${url}` };
}

/** The sign-in code email. No names: it greets nobody. */
export function codeMail(to: string, code: string, minutes: number): Mail {
  // One unbroken run of digits everywhere (the box spaces it out visually): Android's "Copy code" and paste suggestions
  // stop at a space, so "123 456" pasted as "123". The subject leads with the code, where those shortcuts look first.
  const html = emailShell({
    title: 'Your BrickBot sign-in code', preheader: `Your code is ${code}. It works for ${minutes} minutes.`,
    eyebrow: 'Sign-in code', headline: 'Your sign-in code',
    intro: 'Type this code on the sign-in page to finish signing in.',
    action: emailCode(code),
    fine: `The code works for ${minutes} minutes. If you didn’t try to sign in, ignore this email and your account stays safe. Never share this code with anyone.`,
    why: 'You got this email because someone tried to sign in to a BrickBot account with this address.',
  });
  const text = `Your BrickBot sign-in code: ${code}\n\nType it on the sign-in page. It works for ${minutes} minutes.\nIf you didn't try to sign in, ignore this email. Never share this code with anyone.\n`;
  return { to, subject: `${code} is your BrickBot sign-in code`, html, text, debug: `code=${code}` };
}
