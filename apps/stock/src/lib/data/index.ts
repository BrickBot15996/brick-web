import type { StockApi } from './api';
import { liveApi } from './live';
import { previewApi } from './preview';

export const PREVIEW = import.meta.env.VITE_STOCK_PREVIEW === 'true';

/** A build with no preview and no Supabase keys: there is no session, so the app sends the visitor to auth and nothing else is reachable. */
const unconfigured: StockApi = new Proxy({ preview: false, getSession: () => Promise.resolve(null), signOut: () => { location.href = import.meta.env.VITE_AUTH_URL; return Promise.resolve(); }, subscribe: (_c: unknown, s: (c: 'offline') => void) => { s('offline'); return () => {}; } } as unknown as StockApi, {
  get: (t, k) => (k in t ? (t as never)[k] : () => Promise.reject(new Error('Stock is not configured yet.'))),
});

/**
 * The one api the app talks to: sample data under `PREVIEW`, otherwise Supabase. To extend: add to StockApi (./api),
 * implement in ./live and ./preview, expose through a hook in ./hooks.
 */
export const stock: StockApi = PREVIEW ? previewApi : import.meta.env.VITE_SUPABASE_URL ? liveApi : unconfigured;
export * from './types';
export { StaleError } from './api';
