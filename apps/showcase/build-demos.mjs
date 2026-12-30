/**
 * Builds the demo copies of auth, cms and stock into dist/<app>/ (docs/backend.md "Public demo"). DEMO_BUILD makes each app use
 * in-memory sample data, its own folder as base and no Supabase address; the analytics token is cleared to keep them out of it.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

for (const app of ['auth', 'cms', 'stock']) {
  const outDir = fileURLToPath(new URL(`dist/${app}`, import.meta.url));
  execFileSync('pnpm', ['exec', 'vite', 'build', '--outDir', outDir, '--emptyOutDir'], {
    cwd: fileURLToPath(new URL(`../${app}`, import.meta.url)),
    env: { ...process.env, DEMO_BUILD: 'true', CF_BEACON_TOKEN: '' },
    stdio: 'inherit',
  });
  rmSync(`${outDir}/_headers`); // Cloudflare reads only the root one (public/_headers)

  // The yellow notice above every demo screen (.devbar in @brickbot/ui).
  // The tab icons are this site's own root files, shared across the showcase and its demos.
  const html = readFileSync(`${outDir}/index.html`, 'utf8')
    .replace(/(?:\s*<link rel="(?:icon|apple-touch-icon)"[^>]*>)+/, '\n    <link rel="icon" href="/favicon.ico" sizes="48x48" /><link rel="icon" href="/icon.svg" type="image/svg+xml" sizes="any" /><link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
  const root = '<div id="root">';
  if (!html.includes(root)) throw new Error(`No place for the demo notice in the ${app} page.`);
  writeFileSync(`${outDir}/index.html`, html.replace(root, `<div class="devbar devbar--demo" role="note"><span>Demo environment with sample data. Your changes aren’t saved. <a href="/">About the demo</a></span></div>${root}`));

  // A demo that can reach the real project must never be deployed.
  const url = process.env.SUPABASE_URL ?? '';
  for (const f of readdirSync(`${outDir}/assets`).filter((f) => f.endsWith('.js'))) {
    const js = readFileSync(`${outDir}/assets/${f}`, 'utf8');
    if (/https:\/\/[a-z0-9]{20}\.supabase\.co/.test(js) || (url && js.includes(url))) throw new Error(`The ${app} demo contains a Supabase address (${f}).`);
  }
}
