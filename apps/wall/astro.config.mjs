// @ts-check
import { defineConfig } from 'astro/config';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

// Every app reads the root .env (CLAUDE.md §10).
const rootEnv = new URL('../../.env', import.meta.url);
const env = { ...(existsSync(rootEnv) ? parseEnv(readFileSync(rootEnv, 'utf8')) : {}), ...process.env };
const cdn = env.CDN_URL || 'https://cdn.brickbot.ro';
const dev = process.argv.includes('dev');

// Prototype: sample donors, no payments, never deployed or indexed (PRODUCT.md).
export default defineConfig({
  output: 'static',
  redirects: { '/': '/en/' },
  devToolbar: { enabled: false }, // it sits on top of the main button
  vite: {
    // The logo is a CSS mask, which needs CORS; the bucket does not list this port, so dev goes through a proxy.
    server: { allowedHosts: ['.trycloudflare.com'], proxy: { '/cdn': { target: cdn, changeOrigin: true, rewrite: (p) => p.replace(/^\/cdn/, '') } } },
    define: {
      'import.meta.env.PUBLIC_CDN_URL': JSON.stringify(dev ? '/cdn' : cdn),
      'import.meta.env.PUBLIC_SITE_URL': JSON.stringify((env.SITE_URL || 'https://brickbot.ro').replace(/\/$/, '')),
    },
  },
});
