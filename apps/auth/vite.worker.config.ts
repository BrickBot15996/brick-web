/**
 * Builds an app's MCP Worker (`worker/index.ts` -> `worker/dist/index.js`, the `main` of its wrangler.jsonc). Run from the app:
 * `vite build -c ../../packages/mcp/vite.config.ts`. Wrangler could bundle it alone; this puts the public Supabase address
 * and anon key in from the same root .env (or build variables) the app itself is built with, so there is nothing to set twice.
 */
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, new URL('../../', import.meta.url).pathname, ''), ...process.env };
  return {
    envDir: false,
    publicDir: false,
    ssr: { noExternal: true, target: 'webworker' },
    build: { ssr: 'worker/index.ts', outDir: 'worker/dist', emptyOutDir: true, target: 'es2022', rollupOptions: { output: { entryFileNames: 'index.js' } } },
    define: {
      __SUPABASE_URL__: JSON.stringify(env.SUPABASE_URL ?? ''),
      __SUPABASE_ANON_KEY__: JSON.stringify(env.SUPABASE_ANON_KEY ?? ''),
    },
  };
});
