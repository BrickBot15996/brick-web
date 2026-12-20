/**
 * Only the real production host is indexed (CLAUDE.md §2). Every other build (dev.*, localhost, previews)
 * gets noindex meta, an `X-Robots-Tag` header and a `Disallow: /` robots.txt. The `_headers` part lives in
 * astro.config.mjs and must use the same host rule.
 */
export const PRODUCTION_HOST = 'donate.brickbot.ro';

export function isProduction(site: URL | string | undefined): boolean {
  if (!site) return false;
  return new URL(site).hostname === PRODUCTION_HOST;
}
