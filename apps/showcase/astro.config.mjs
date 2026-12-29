// @ts-check
import { defineConfig } from 'astro/config';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

// Every app reads the root .env (CLAUDE.md §10); browser-safe values are mapped to PUBLIC_ here.
const rootEnv = new URL('../../.env', import.meta.url);
const env = { ...(existsSync(rootEnv) ? parseEnv(readFileSync(rootEnv, 'utf8')) : {}), ...process.env };

export default defineConfig({
  site: 'https://apps.brickbot.ro',
  output: 'static',
  // The CSP (public/_headers) allows no inline scripts.
  vite: {
    build: { assetsInlineLimit: 0 },
    ssr: { noExternal: ['@brickbot/supabase'] },
    define: {
      'import.meta.env.PUBLIC_SITE_URL': JSON.stringify((env.SITE_URL || 'https://brickbot.ro').replace(/\/$/, '')),
      'import.meta.env.PUBLIC_LINKS_URL': JSON.stringify((env.LINKS_URL || 'https://links.brickbot.ro').replace(/\/$/, '')),
      // Cloudflare Web Analytics beacon token (set per Worker in Cloudflare Builds).
      'import.meta.env.PUBLIC_CF_BEACON_TOKEN': JSON.stringify((env.CF_BEACON_TOKEN || '').trim()),
    },
  },
});
