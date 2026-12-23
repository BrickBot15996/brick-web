// @ts-check
import { defineConfig } from 'astro/config';
import { appendFileSync, existsSync, readFileSync, renameSync, rmdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

// Every app reads the root .env (CLAUDE.md §10); browser-safe values are mapped to PUBLIC_ here.
const rootEnv = new URL('../../.env', import.meta.url);
const env = { ...(existsSync(rootEnv) ? parseEnv(readFileSync(rootEnv, 'utf8')) : {}), ...process.env };
// Build-time secrets (never mapped to PUBLIC_) are read from process.env by server-side code, e.g. src/lib/ftcevents.ts.
for (const k of ['FTC_EVENTS_USERNAME', 'FTC_EVENTS_TOKEN']) if (env[k] && !process.env[k]) process.env[k] = env[k];

// Supabase for the build (all content is read at build time, see @brickbot/content). `astro dev` prefers the local stack
// when SUPABASE_DEV_* are set, like apps/cms/vite.config.ts. Only frontmatter reads these; nothing reaches the browser.
const dev = process.argv.includes('dev');
const useDevDb = dev && env.SUPABASE_DEV_URL && env.SUPABASE_DEV_ANON_KEY;
const supabaseUrl = useDevDb ? env.SUPABASE_DEV_URL : env.SUPABASE_URL;
const supabaseKey = useDevDb ? env.SUPABASE_DEV_ANON_KEY : env.SUPABASE_ANON_KEY;

// Non-production builds are never indexed: only the exact host brickbot.ro is (same rule as src/lib/indexing.ts).
const siteUrl = env.SITE_URL || 'https://brickbot.ro';
const isProduction = new URL(siteUrl).hostname === 'brickbot.ro';
/** @type {import('astro').AstroIntegration} */
const noindexHeaders = {
  name: 'noindex-headers',
  hooks: {
    'astro:build:done': ({ dir }) => {
      if (isProduction) return;
      appendFileSync(fileURLToPath(new URL('_headers', dir)), '\n# Non-production build: never indexed\n/*\n  X-Robots-Tag: noindex, nofollow\n');
    },
  },
};

// Vite's dev and preview servers send public files with `no-cache`, so every page navigation re-checks the font and the
// text paints before it arrives. Serve the fonts with the same long cache as production (public/_headers).
/** @type {import('vite').Connect.NextHandleFunction} */
const serveFonts = (req, res, next) => {
  const m = req.url?.match(/^\/fonts\/([\w-]+\.woff2)(?:\?.*)?$/);
  if (!m) return next();
  try {
    const buf = readFileSync(new URL(`./public/fonts/${m[1]}`, import.meta.url));
    res.writeHead(200, { 'Content-Type': 'font/woff2', 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=31536000, immutable' });
    res.end(buf);
  } catch { next(); }
};
/** @type {import('vite').Plugin} */
const cachedFonts = { name: 'cached-fonts', configureServer: (s) => { s.middlewares.use(serveFonts); }, configurePreviewServer: (s) => { s.middlewares.use(serveFonts); } };

export default defineConfig({
  site: siteUrl,
  output: 'static',
  build: { format: 'directory' },
  integrations: [noindexHeaders, {
    // src/pages/redirects.txt.ts renders the `_redirects` file (legacy redirects + the CMS short URLs); Cloudflare reads it
    // under its real name, so it is renamed once the build is done.
    name: 'redirects-file',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const from = fileURLToPath(new URL('redirects.txt', dir));
        if (existsSync(from)) renameSync(from, fileURLToPath(new URL('_redirects', dir)));
      },
    },
  }, {
    // Cloudflare serves the nearest `404.html` up the path, so /ro/anything gets the Romanian one.
    // Directory format would emit `ro/404/index.html`, which that lookup never finds.
    name: 'localized-404',
    hooks: {
      'astro:build:done': ({ dir }) => {
        for (const l of ['en', 'ro']) {
          const d = fileURLToPath(new URL(`${l}/404/`, dir));
          if (existsSync(`${d}index.html`)) { renameSync(`${d}index.html`, fileURLToPath(new URL(`${l}/404.html`, dir))); rmdirSync(d); }
        }
      },
    },
  }],
  vite: {
    plugins: [cachedFonts],
    ssr: { noExternal: ['@brickbot/content'] },
    // Lets `pnpm tunnel` (Cloudflare quick tunnel) reach the dev and preview servers.
    server: { allowedHosts: ['.trycloudflare.com'] },
    preview: { allowedHosts: ['.trycloudflare.com'] },
    define: {
      'import.meta.env.PUBLIC_CDN_URL': JSON.stringify(env.CDN_URL || 'https://cdn.brickbot.ro'),
      'import.meta.env.SUPABASE_URL': JSON.stringify(supabaseUrl ?? ''),
      'import.meta.env.SUPABASE_ANON_KEY': JSON.stringify(supabaseKey ?? ''),
      // The contact form posts to the `contact` Edge Function of that project only when CONTACT_FORM=on (CORS lets
      // only the website's origins through): without it the form shows "isn't connected yet, email us". The URL is the build's Supabase URL.
      'import.meta.env.PUBLIC_CONTACT_ENDPOINT': JSON.stringify(env.CONTACT_FORM === 'on' && supabaseUrl ? `${String(supabaseUrl).replace(/\/$/, '')}/functions/v1/contact` : ''),
      // The donation pop-up: Stripe's public key and the `donate` Edge Function. Without a key the button opens the payment link.
      // DONATE_FUNCTION_URL points `astro dev` at a locally served function.
      'import.meta.env.PUBLIC_STRIPE_KEY': JSON.stringify(env.STRIPE_PUBLISHABLE_KEY ?? ''),
      'import.meta.env.PUBLIC_DONATE_ENDPOINT': JSON.stringify(env.DONATE_FUNCTION_URL || `${String(supabaseUrl ?? '').replace(/\/$/, '')}/functions/v1/donate`),
      // The real key from SETUP.md "Turnstile". Cloudflare's always-pass test key (which shows a "For testing only" banner)
      // is used only under `astro dev`; a build without a key renders no widget (src/components/pages/Contact.astro).
      'import.meta.env.PUBLIC_TURNSTILE_SITE_KEY': JSON.stringify(env.TURNSTILE_SITE_KEY || (dev ? '1x00000000000000000000AA' : '')),
      // Cloudflare Web Analytics beacon token (set per Worker in Cloudflare Builds; omitted in `astro dev`).
      'import.meta.env.PUBLIC_CF_BEACON_TOKEN': JSON.stringify(dev ? '' : (env.CF_BEACON_TOKEN || env.CF_WEB_ANALYTICS_TOKEN_WEBSITE || '').trim()),
    },
  },
});
