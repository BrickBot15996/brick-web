// @ts-check
import { defineConfig } from 'astro/config';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

// Every app reads the root .env (CLAUDE.md §10); browser-safe values are mapped to PUBLIC_ here.
const rootEnv = new URL('../../.env', import.meta.url);
const env = { ...(existsSync(rootEnv) ? parseEnv(readFileSync(rootEnv, 'utf8')) : {}), ...process.env };

// Supabase for the build (the page's content is read at build time, see @brickbot/content). `astro dev` prefers the local
// stack when SUPABASE_DEV_* are set, like apps/cms/vite.config.ts. Only frontmatter reads these; nothing reaches the browser.
const dev = process.argv.includes('dev');
const useDevDb = dev && env.SUPABASE_DEV_URL && env.SUPABASE_DEV_ANON_KEY;
const supabaseUrl = useDevDb ? env.SUPABASE_DEV_URL : env.SUPABASE_URL;
const supabaseKey = useDevDb ? env.SUPABASE_DEV_ANON_KEY : env.SUPABASE_ANON_KEY;

// Non-production builds are never indexed: only the exact host donate.brickbot.ro is (same rule as src/lib/indexing.ts).
const siteUrl = env.DONATE_URL || 'https://donate.brickbot.ro';
const isProduction = new URL(siteUrl).hostname === 'donate.brickbot.ro';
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
  integrations: [noindexHeaders],
  build: { format: 'directory' },
  vite: {
    plugins: [cachedFonts],
    ssr: { noExternal: ['@brickbot/content'] },
    server: { allowedHosts: ['.trycloudflare.com'] },
    preview: { allowedHosts: ['.trycloudflare.com'] },
    define: {
      // The website the footer, the companies card and the legal links point to (follows SITE_URL, so dev builds link to the dev site).
      'import.meta.env.PUBLIC_SITE_URL': JSON.stringify((env.SITE_URL || 'https://brickbot.ro').replace(/\/$/, '')),
      // The browser refreshes the progress and starts payments against Supabase: the URL and the anon key are public by design.
      'import.meta.env.SUPABASE_URL': JSON.stringify(supabaseUrl ?? ''),
      'import.meta.env.SUPABASE_ANON_KEY': JSON.stringify(supabaseKey ?? ''),
      'import.meta.env.PUBLIC_SUPABASE_URL': JSON.stringify(supabaseUrl ?? ''),
      'import.meta.env.PUBLIC_SUPABASE_ANON_KEY': JSON.stringify(supabaseKey ?? ''),
      'import.meta.env.PUBLIC_CDN_URL': JSON.stringify(env.CDN_URL || 'https://cdn.brickbot.ro'),
      // Opt-in for a build with the marked sample catalogue (src/lib/sample.json) while the tables are missing; never set on a deploy.
      'import.meta.env.DONATE_SAMPLE': JSON.stringify(env.DONATE_SAMPLE === '1' && !isProduction),
      // `astro dev` shows the sample catalogue, like the CMS's dev preview; DONATE_LIVE=1 reads the real Supabase data instead.
      'import.meta.env.DONATE_LIVE': JSON.stringify(env.DONATE_LIVE === '1'),
      // Cloudflare Web Analytics beacon token (set per Worker in Cloudflare Builds; omitted in `astro dev`).
      'import.meta.env.PUBLIC_CF_BEACON_TOKEN': JSON.stringify(dev ? '' : (env.CF_BEACON_TOKEN || '').trim()),
    },
  },
});
