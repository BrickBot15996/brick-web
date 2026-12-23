// Cloudflare Turnstile check, shared by the contact form and the donation pop-up. Fails closed.
const TURNSTILE_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TIMEOUT_MS = 10_000;

export async function turnstileOk(token: string, ip: string | null): Promise<boolean> {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY');
  if (!secret) {
    console.error('TURNSTILE_SECRET_KEY is not set');
    return false;
  }
  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set('remoteip', ip);
  try {
    const res = await fetch(TURNSTILE_URL, { method: 'POST', body: form, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) {
      await res.body?.cancel();
      console.error(`turnstile answered ${res.status}`);
      return false;
    }
    const data = await res.json();
    return data?.success === true;
  } catch {
    console.error('turnstile unreachable');
    return false;
  }
}
