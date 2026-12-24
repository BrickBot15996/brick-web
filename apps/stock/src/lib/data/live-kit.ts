import { getSupabase } from '@brickbot/supabase';
import { StaleError } from './api';

/** The Supabase client, created on first use. */
export const sb = () => getSupabase();

type DbError = { message?: string; code?: string; details?: string | null; hint?: string | null };

/**
 * Turns a Supabase/Postgres error into an Error whose message is safe to show; never leaks SQL.
 * The stock RPCs raise: 42501 not allowed · 22023 invalid input (message is written for people) · PT404 not found ·
 * PT409 conflict (stale write, or a type that already exists).
 */
export function fail(error: DbError): never {
  const code = error.code ?? '';
  const msg = error.message ?? '';
  if (code === '42501' || /row-level security|permission denied/i.test(msg)) throw new Error("You don't have permission to do this.");
  if (code === 'PGRST301' || code === 'PGRST303' || /^JWT/i.test(msg)) throw new Error('Your session has ended. Reload the page to sign in again.');
  if (code === 'PT409' || code === '409') {
    if (/someone else/i.test(msg)) throw new StaleError('Someone else changed this part. It was reloaded, try again.');
    throw new Error(msg || 'That already exists.');
  }
  if (code === 'PT404' || code === '404') {
    if (/shipment/i.test(msg)) throw new Error('That shipment is gone. The list was reloaded.');
    if (/type/i.test(msg)) throw new Error('That type is gone. The list was reloaded.');
    throw new Error(/bucket/i.test(msg) ? 'Those pieces are gone. The part was reloaded.' : 'That part is gone. It was reloaded.');
  }
  if (code === '22023') throw new Error(msg || "One of the values isn't allowed.");
  if (!code && /fetch|network|load failed|timeout/i.test(msg)) throw new Error("Can't reach the server. Check your connection.");
  console.warn('Supabase error', code, msg);
  throw new Error('Something went wrong. Try again.');
}

type Response = { data: unknown; error: DbError | null };
type DataOf<Q> = Q extends PromiseLike<infer R> ? (R extends { error: null; data: infer D } ? D : never) : never;

/** Awaits a query or rpc call and returns its data, or throws a safe Error (see `fail`). */
export async function unwrap<Q extends PromiseLike<Response>>(query: Q): Promise<DataOf<Q>>;
export async function unwrap(query: PromiseLike<Response>): Promise<unknown> {
  let res;
  try { res = await query; } catch (e) { return fail({ message: e instanceof Error ? e.message : String(e) }); }
  if (res.error) return fail(res.error);
  return res.data;
}
