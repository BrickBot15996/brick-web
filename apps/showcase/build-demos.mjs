/**
 * Builds the demo copies of auth, cms and stock into dist/<app>/ (docs/backend.md "Public demo"). DEMO_BUILD makes each app use
 * in-memory sample data, its own folder as base and no Supabase address; the analytics token is cleared to keep them out of it.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

for (const app of ['auth', 'cms', 'stock']) {
  const outDir = fileURLToPath(new URL(`dist/${app}`, import.meta.url));
  execFileSync('pnpm', ['exec', 'vite', 'build', '--outDir', outDir, '--emptyOutDir'], {
    cwd: fileURLToPath(new URL(`../${app}`, import.meta.url)),
    env: { ...process.env, DEMO_BUILD: 'true', CF_BEACON_TOKEN: '' },
    stdio: 'inherit',
  });
  rmSync(`${outDir}/_headers`); // Cloudflare reads only the root one (public/_headers)

  // A demo that can reach the real project must never be deployed.
  const url = process.env.SUPABASE_URL ?? '';
  for (const f of readdirSync(`${outDir}/assets`).filter((f) => f.endsWith('.js'))) {
    const js = readFileSync(`${outDir}/assets/${f}`, 'utf8');
    if (/https:\/\/[a-z0-9]{20}\.supabase\.co/.test(js) || (url && js.includes(url))) throw new Error(`The ${app} demo contains a Supabase address (${f}).`);
  }
}
