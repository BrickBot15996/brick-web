/**
 * The public demo on apps.brickbot.ro (docs/backend.md "Public demo"): auth, cms and stock built with DEMO_BUILD=true run on their
 * in-memory sample data under /auth/, /cms/ and /stock/ of one origin. No Supabase, so this sign-in protects nothing and is
 * printed on the page; it only shows the real sign-in page. The emailed code is skipped: there is no inbox.
 */
export const DEMO_ACCOUNT = { email: 'demo@brickbot.ro', password: 'brickbot-demo' };

const KEY = 'bb-demo-session';
/** Shared by the three apps through the origin's storage. */
export const demoSession = {
  active(): boolean { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } },
  start(): void { try { localStorage.setItem(KEY, '1'); } catch { /* storage blocked: the demo stays signed out */ } },
  end(): void { try { localStorage.removeItem(KEY); } catch { /* nothing stored */ } },
};

/**
 * Options for TanStack's createBrowserHistory, so an app served under `base` ("/cms/") still sees and pushes plain paths ("/blog").
 * The router's own `basepath` is not enough: many screens push raw paths through `router.history`.
 */
export function historyUnder(base: string) {
  const prefix = base.replace(/\/$/, '');
  return {
    createHref: (path: string) => prefix + path,
    parseLocation: () => {
      const { pathname: full, search, hash } = window.location;
      const pathname = (full === prefix || full.startsWith(`${prefix}/`) ? full.slice(prefix.length) : full) || '/';
      return { href: pathname + search + hash, pathname, search, hash, state: window.history.state };
    },
  };
}
