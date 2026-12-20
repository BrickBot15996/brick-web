import { createContent } from '@brickbot/content';

/** One instance per build: every loader is memoized, so the page and any future route share a single fetch. */
export const content = createContent({
  SUPABASE_URL: import.meta.env.SUPABASE_URL,
  SUPABASE_ANON_KEY: import.meta.env.SUPABASE_ANON_KEY,
  CDN_URL: import.meta.env.PUBLIC_CDN_URL,
});
