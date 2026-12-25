import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { must, serveMcp, tool, ToolError } from '../worker/server.ts';

// The database's answer to ai_session, and what the server sent it.
let session, seen;
beforeEach(() => { session = { status: 200, body: { email: 'ana@x.test', permissions: ['stock'], verified: true } }; seen = []; });
globalThis.fetch = async (url, init) => {
  seen.push([String(url), new Headers(init.headers).get('authorization')]);
  return new Response(JSON.stringify(session.body), { status: session.status, headers: { 'Content-Type': 'application/json' } });
};
const handle = serveMcp({
  name: 'Test', instructions: 'Hi.', supabaseUrl: 'https://db.test', anonKey: 'anon',
  tools: [
    tool({ name: 'echo', description: 'e', kind: 'read', needs: (p) => p.includes('stock'), input: z.object({ n: z.number() }), run: async (a, c) => ({ n: a.n, as: c.email }) }),
    tool({ name: 'refuse', description: 'r', needs: () => true, input: z.object({}), run: async () => { throw new ToolError('Say why.'); } }),
    tool({ name: 'crash', description: 'c', needs: () => true, input: z.object({}), run: async () => { throw new Error('secret detail'); } }),
    tool({ name: 'hidden', description: 'h', needs: (p) => p.includes('cms.website'), input: z.object({}), run: async () => 1 }),
  ],
});
const post = (body, auth = 'Bearer tok') => handle(new Request('https://app.test/mcp', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: auth ? { authorization: auth } : {} }));
const rpc = async (method, params) => (await post({ jsonrpc: '2.0', id: 1, method, params })).json();
const callTool = async (name, args) => (await rpc('tools/call', { name, arguments: args }));

test('without a token it says where to sign in, and never asks the database', async () => {
  const r = await post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, null);
  assert.equal(r.status, 401);
  const where = /resource_metadata="([^"]+)"/.exec(r.headers.get('www-authenticate'))[1];
  assert.equal(seen.length, 0);
  const meta = await (await handle(new Request(where))).json();
  assert.deepEqual([meta.resource, meta.authorization_servers, meta.scopes_supported], ['https://app.test/mcp', ['https://db.test/auth/v1'], ['email']]);
});

test('an expired token, or a session nobody approved, must sign in again', async () => {
  session = { status: 401, body: { code: 'PGRST303', message: 'JWT expired' } };
  assert.equal((await post({ jsonrpc: '2.0', id: 1, method: 'ping' })).status, 401);
  session = { status: 200, body: { email: 'ana@x.test', permissions: [], verified: false } };
  assert.equal((await post({ jsonrpc: '2.0', id: 1, method: 'ping' })).status, 401);
});

test('a browser session is refused, and a database failure is not taken for a sign-in problem', async () => {
  session = { status: 403, body: { code: '42501', message: 'x' } };
  assert.equal((await post({ jsonrpc: '2.0', id: 1, method: 'ping' })).status, 403);
  session = { status: 500, body: { code: 'XX000', message: 'x' } };
  assert.equal((await post({ jsonrpc: '2.0', id: 1, method: 'ping' })).status, 503);
});

test('every call goes to the database as the member', async () => {
  await rpc('ping');
  assert.deepEqual(seen, [['https://db.test/rest/v1/rpc/ai_session', 'Bearer tok']]);
});

test('tools: only the ones the account may use, and only with the right arguments', async () => {
  assert.deepEqual((await rpc('tools/list')).result.tools.map((t) => t.name), ['echo', 'refuse', 'crash']);
  assert.equal((await callTool('hidden', {})).error.code, -32602);
  assert.equal((await callTool('echo', { n: 2 })).result.content[0].text, '{"n":2,"as":"ana@x.test"}');
  for (const bad of [{ n: '2' }, {}, { n: 2, extra: 1 }]) assert.equal((await callTool('echo', bad)).result.isError, true);
});

test('failures: a reason is passed on, a crash is not', async () => {
  const quiet = console.error; console.error = () => {};
  assert.equal((await callTool('refuse', {})).result.content[0].text, 'Say why.');
  assert.doesNotMatch(JSON.stringify(await callTool('crash', {})), /secret detail/);
  console.error = quiet;
  await assert.rejects(must(Promise.resolve({ data: null, error: { code: '42501', message: 'row-level security' } })), /not allowed/);
});

test('protocol edges', async () => {
  assert.equal((await post('{')).status, 400);
  assert.equal((await post({ id: 1, method: 'ping' })).status, 400);
  assert.equal((await post({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
  assert.equal((await rpc('nope')).error.code, -32601);
  assert.equal((await handle(new Request('https://app.test/mcp'))).status, 405);
  assert.equal((await rpc('initialize', { protocolVersion: '1999-01-01' })).result.protocolVersion, '2025-11-25');
});
