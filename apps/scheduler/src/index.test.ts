import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './index.ts';

const env = { DEPLOY_HOOK_WEBSITE: 'https://hook.test/secret-id', SUPABASE_URL: 'https://db.test', SUPABASE_ANON_KEY: 'anon' };
const fakeFetch = (hookStatus: number) => mock.method(globalThis, 'fetch', async (url: string) => new Response('{}', { status: url.startsWith('https://hook.test') ? hookStatus : 200 }));

test('posts the hook and reads Supabase', async () => {
  const f = fakeFetch(200);
  await run(env);
  assert.deepEqual(f.mock.calls.map((c) => [c.arguments[0], (c.arguments[1] as RequestInit | undefined)?.method]), [
    ['https://hook.test/secret-id', 'POST'],
    ['https://db.test/rest/v1/site_settings?select=id&limit=1', undefined],
  ]);
  f.mock.restore();
});
test('a failed build still pings Supabase, and the run fails', async () => {
  const f = fakeFetch(500);
  await assert.rejects(run(env), { message: 'website build: answered 500' });
  assert.equal(f.mock.callCount(), 2);
  f.mock.restore();
});
test('an error never shows the hook address', async () => {
  const f = mock.method(globalThis, 'fetch', async (url: string) => { throw new TypeError(`Invalid URL: ${url}`); });
  await assert.rejects(run(env), (e: Error) => !e.message.includes('secret-id'));
  f.mock.restore();
});
