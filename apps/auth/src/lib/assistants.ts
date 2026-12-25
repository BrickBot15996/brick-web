/**
 * Where an AI assistant may send the member back to after they click Allow. Anyone can register an assistant under any
 * name, so the address is the only part that can be trusted: a page elsewhere calling itself "Claude" would otherwise get
 * a working connection to the member's account. Add a host here when the team starts using another assistant.
 */
const HOSTS = ['claude.ai', 'claude.com', 'chatgpt.com'];

/** What to call the destination on the approval page, or null when it isn't one we know. */
export function destination(returnTo: string): string | null {
  let u: URL;
  try { u = new URL(returnTo); } catch { return null; }
  if (u.username || u.password) return null;
  if (u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) return 'an app on this computer';
  if (u.protocol === 'https:' && HOSTS.includes(u.hostname)) return u.hostname;
  return null;
}
