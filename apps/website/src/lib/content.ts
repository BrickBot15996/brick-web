/**
 * The website's content comes from Supabase at build time (@brickbot/content, CLAUDE.md §2): one memoized instance per
 * build, so every page and component shares a single fetch. There is no hardcoded fallback; a missing key, an unreachable
 * project or an invalid row fails the build with a clear message.
 */
import { createContent } from '@brickbot/content';

export const content = createContent({
  SUPABASE_URL: import.meta.env.SUPABASE_URL,
  SUPABASE_ANON_KEY: import.meta.env.SUPABASE_ANON_KEY,
  CDN_URL: import.meta.env.PUBLIC_CDN_URL,
});
