import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const origin = (u: string | undefined): string => { try { return u ? new URL(u).origin : ''; } catch { return ''; } };

/**
 * Writes dist/_headers for Cloudflare Workers static assets (the URLs come from env, so it is generated, not static).
 * The CSP allows only what this app loads: its own files, the CDN (images, video), Supabase (REST, Auth, functions).
 * Build only: `vite dev` needs inline scripts for hot reload and is never served with these headers.
 */
function securityHeaders(env: Record<string, string | undefined>): Plugin {
  return {
    name: 'brickbot-security-headers',
    apply: 'build',
    generateBundle() {
      const cdn = origin(env.CDN_URL || 'https://cdn.brickbot.ro');
      const supabase = origin(env.SUPABASE_URL);
      const cfBeacon = Boolean(env.CF_BEACON_TOKEN?.trim());
      const csp = [
        "default-src 'self'",
        `script-src 'self'${cfBeacon ? ' https://static.cloudflareinsights.com' : ''}`,
        "style-src 'self' 'unsafe-inline'",
        `img-src 'self' data: blob: ${cdn}`,
        `media-src 'self' blob: ${cdn}`,
        "font-src 'self'",
        `connect-src 'self' ${supabase}${cfBeacon ? ' https://cloudflareinsights.com' : ''}`.replace(/\s+/g, ' ').trim(),
        "frame-ancestors 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "object-src 'none'",
      ].join('; ');
      const source = [
        '/fonts/*',
        '  Cache-Control: public, max-age=31536000, immutable',
        '/*',
        '  X-Robots-Tag: noindex',
        '  X-Frame-Options: DENY',
        `  Content-Security-Policy: ${csp}`,
        '  X-Content-Type-Options: nosniff',
        '  Referrer-Policy: strict-origin-when-cross-origin',
        '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
        '',
      ].join('\n');
      this.emitFile({ type: 'asset', fileName: '_headers', source });
    },
  };
}


function cfWebAnalytics(token: string | undefined): Plugin {
  const trimmed = token?.trim();
  return {
    name: 'brickbot-cf-web-analytics',
    apply: 'build',
    transformIndexHtml() {
      if (!trimmed) return [];
      return [{
        tag: 'script',
        attrs: { defer: true, src: 'https://static.cloudflareinsights.com/beacon.min.js', 'data-cf-beacon': JSON.stringify({ token: trimmed }) },
        injectTo: 'body',
      }];
    },
  };
}

// Every app reads the root .env (CLAUDE.md §10). Only [public] values are mapped to the browser here.
export default defineConfig(({ mode, command }) => {
  const env = { ...loadEnv(mode, new URL('../../', import.meta.url).pathname, ''), ...process.env };
  const pub = (v: string | undefined, fallback = '') => JSON.stringify(v ?? fallback);
  // `vite dev` talks to the local Supabase stack (`supabase start`) when SUPABASE_DEV_* are set, and to local sibling apps.
  const dev = command === 'serve';
  // The public demo (apps/showcase builds it): sample data under /auth/ of apps.brickbot.ro, and never a Supabase address.
  const demo = env.DEMO_BUILD === 'true';
  const supabaseUrl = dev && env.SUPABASE_DEV_URL && env.SUPABASE_DEV_ANON_KEY ? env.SUPABASE_DEV_URL : demo ? '' : env.SUPABASE_URL;
  const supabaseKey = dev && env.SUPABASE_DEV_URL && env.SUPABASE_DEV_ANON_KEY ? env.SUPABASE_DEV_ANON_KEY : demo ? '' : env.SUPABASE_ANON_KEY;
  const cmsUrl = dev ? 'http://127.0.0.1:5173' : demo ? '/cms/' : env.CMS_URL;
  const stockUrl = dev ? 'http://127.0.0.1:5175' : demo ? '/stock/' : env.STOCK_URL;
  return {
    plugins: [react(), tailwindcss(), securityHeaders(env), cfWebAnalytics(env.CF_BEACON_TOKEN)],
    base: demo ? '/auth/' : '/',
    envDir: false,
    build: {
      rollupOptions: {
        output: {
          // Vendor code is split by library family (as in the CMS) so no chunk passes the size warning and each library caches on its own.
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (/[\\/]node_modules[\\/](?:\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?(?:@supabase|@brickbot[\\/]supabase)[\\/]/.test(id) || id.includes('/iso-url/') || id.includes('/tslib/')) return 'supabase';
            if (/[\\/]@tanstack[\\/]/.test(id)) return 'tanstack';
            if (/[\\/](?:react|react-dom|scheduler)[\\/]/.test(id)) return 'react';
            return undefined;
          },
        },
      },
    },
    define: {
      'import.meta.env.VITE_DEMO': pub(String(demo)),
      'import.meta.env.VITE_SUPABASE_URL': pub(supabaseUrl),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': pub(supabaseKey),
      'import.meta.env.VITE_CDN_URL': pub(env.CDN_URL, 'https://cdn.brickbot.ro'),
      // Until the owner uploads docs/cdn-manifest.md, media is served from public/preview at the same keys.
      'import.meta.env.VITE_CDN_PREVIEW': pub(demo ? 'true' : env.CDN_PREVIEW, 'true'),
      'import.meta.env.VITE_CMS_URL': pub(cmsUrl, 'https://cms.brickbot.ro'),
      'import.meta.env.VITE_STOCK_URL': pub(stockUrl, 'https://stock.brickbot.ro'),
      // Same rule as the CMS: `vite dev` defaults to the in-memory preview (it admits any password) unless AUTH_PREVIEW=false;
      // a build only previews when AUTH_PREVIEW=true is set (src/lib/auth.ts).
      'import.meta.env.VITE_AUTH_PREVIEW': pub(demo ? 'true' : env.AUTH_PREVIEW || undefined, dev ? 'true' : 'false'),
      'import.meta.env.VITE_WEBSITE_URL': pub(env.SITE_URL, 'https://brickbot.ro'),
    },
  };
});
