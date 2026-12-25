/**
 * Where an AI assistant may send the member back to after they click Allow. Anyone can register an assistant under any
 * name, so the address is the only part that can be trusted: a page elsewhere calling itself "Claude" would otherwise get
 * a working connection to the member's account. To support another one, add it here and in the database's `ai_name()`.
 */
const HOSTED: [name: string, returnTo: RegExp][] = [
  ['Claude', /^https:\/\/claude\.(ai|com)\/api\/mcp\//],
  ['ChatGPT', /^https:\/\/chatgpt\.com\/connector(_platform_oauth_redirect|\/oauth\/)/],
  // Google passes sign-ins for every developer's app through this host; only Gemini's own have this prefix.
  ['Gemini', /^https:\/\/oauth-redirect\.googleusercontent\.com\/[ar]\/user_bound_custom-mcp-/],
  ['Grok', /^https:\/\/grok\.com\/connectors-oauth-exchange-code/],
];

/** Where the approval page would send the member, or null when it isn't an address we know. `name` is set for hosted assistants. */
export function destination(returnTo: string): { name: string | null; where: string } | null {
  let u: URL;
  try { u = new URL(returnTo); } catch { return null; }
  if (u.username || u.password) return null;
  if (u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) return { name: null, where: 'an app on this computer' };
  const name = HOSTED.find(([, re]) => re.test(u.href))?.[0];
  return name ? { name, where: name } : null;
}

/** A connected assistant's name as people know it: Gemini registers as "Google". */
export const shownName = (name: string) => (name === 'Google' ? 'Gemini' : name || 'AI assistant');
