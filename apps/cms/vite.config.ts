import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const origin = (u: string | undefined): string => { try { return u ? new URL(u).origin : ''; } catch { return ''; } };

/**
 * Writes dist/_headers for Cloudflare Workers static assets (the URLs come from env, so it is generated, not static).
 * The CSP allows only what this app loads: its own files, the CDN (images, video), Supabase (REST, Auth, functions) and the R2 upload endpoint.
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
        // wasm-unsafe-eval: Safari encodes WebP with a Wasm libwebp (lib/data/media-upload.ts); it allows Wasm only, not eval.
        `script-src 'self' 'wasm-unsafe-eval'${cfBeacon ? ' https://static.cloudflareinsights.com' : ''}`,
        "style-src 'self' 'unsafe-inline'",
        `img-src 'self' data: blob: ${cdn} https://i.ytimg.com`,
        `media-src 'self' blob: ${cdn}`,
        "font-src 'self'",
        `connect-src 'self' ${supabase} https://*.r2.cloudflarestorage.com${cfBeacon ? ' https://cloudflareinsights.com' : ''}`.replace(/\s+/g, ' ').trim(),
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
  // The public demo (apps/showcase builds it): sample data under /cms/ of apps.brickbot.ro, and never a Supabase address.
  const demo = env.DEMO_BUILD === 'true';
  const supabaseUrl = dev && env.SUPABASE_DEV_URL && env.SUPABASE_DEV_ANON_KEY ? env.SUPABASE_DEV_URL : demo ? '' : env.SUPABASE_URL;
  const supabaseKey = dev && env.SUPABASE_DEV_URL && env.SUPABASE_DEV_ANON_KEY ? env.SUPABASE_DEV_ANON_KEY : demo ? '' : env.SUPABASE_ANON_KEY;
  const authUrl = dev ? 'http://127.0.0.1:5174' : demo ? '/auth' : env.AUTH_URL;
  // Sample data and a fake member: on under `vite dev` unless CMS_PREVIEW says otherwise, off in builds unless CMS_PREVIEW=true.
  const cmsPreview = demo ? 'true' : env.CMS_PREVIEW || (dev ? 'true' : 'false');
  return {
    plugins: [react(), tailwindcss(), securityHeaders(env), cfWebAnalytics(env.CF_BEACON_TOKEN)],
    base: demo ? '/cms/' : '/',
    envDir: false,
    // Pre-bundling would break the codec's `new URL('…wasm', import.meta.url)` lookup in dev.
    optimizeDeps: { exclude: ['@jsquash/webp'] },
    build: {
      rollupOptions: {
        output: {
          // Vendor code is split by library family so the app chunk stays small and each library caches on its own.
          // Lazy route chunks (the modules) are left to Rollup's own splitting.
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (/[\\/]node_modules[\\/](?:\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?(?:@supabase|@brickbot[\\/]supabase)[\\/]/.test(id) || id.includes('/iso-url/') || id.includes('/tslib/')) return 'supabase';
            if (/[\\/](?:@tiptap|prosemirror-[a-z-]+|orderedmap|rope-sequence|w3c-keyname|linkifyjs|markdown-it|entities|mdurl|uc\.micro|linkify-it|punycode\.js|crelt)[\\/]/.test(id)) return 'tiptap';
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
      // Sample-data builds read media from public/preview at the same keys; a live build always reads the real CDN.
      'import.meta.env.VITE_CDN_PREVIEW': pub(demo ? 'true' : env.CDN_PREVIEW || undefined, cmsPreview),
      'import.meta.env.VITE_AUTH_URL': pub(authUrl, 'https://auth.brickbot.ro'),
      'import.meta.env.VITE_WEBSITE_URL': pub(env.SITE_URL, 'https://brickbot.ro'),
      'import.meta.env.VITE_LINKS_URL': pub(env.LINKS_URL, 'https://links.brickbot.ro'),
      // Off unless explicitly set, except under `vite dev`: a preview build runs on in-memory sample data with a fake member.
      'import.meta.env.VITE_CMS_PREVIEW': pub(cmsPreview),
    },
  };
});
