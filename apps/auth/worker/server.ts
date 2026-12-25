/**
 * The protocol half of the MCP server (docs/backend.md "AI assistants"): Streamable HTTP, stateless, tools only.
 * It holds no secret and decides nothing about access: every call runs in Supabase as the member who connected the
 * assistant, so RLS applies and the database marks the change with the assistant's name.
 *
 * shortcut: the protocol is written by hand (six messages) instead of using the official SDK, which brings Express and
 * Ajv into a free Worker with 10 ms of CPU per request; switch to the SDK if a server needs streaming, prompts or resources.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';

export interface Ctx {
  /** Acts as the member. */
  db: SupabaseClient;
  email: string;
  permissions: string[];
}

export interface Tool<S extends z.AnyZodObject = z.AnyZodObject> {
  name: string;
  description: string;
  input: S;
  /** Hints for the assistant's own confirmation prompts. A tool that is neither adds or changes things. */
  kind?: 'read' | 'delete';
  /** Who sees the tool. The database checks again. */
  needs: (permissions: string[]) => boolean;
  run(args: z.output<S>, ctx: Ctx): Promise<unknown>;
}
/** Keeps the argument types of `run` when tools are listed in one array. */
export const tool = <S extends z.AnyZodObject>(t: Tool<S>): Tool => t as unknown as Tool;

/** A failure the assistant should read and act on. */
export class ToolError extends Error {}

type DbError = { message: string; code?: string; details?: string | null; hint?: string | null };
/** The data of a query, or a ToolError with the database's own reason, which says what to fix. */
export async function must<T>(query: PromiseLike<{ data: T; error: DbError | null }>): Promise<T> {
  const { data, error } = await query;
  if (!error) return data;
  if (error.code === '42501') throw new ToolError('This account is not allowed to do that.');
  throw new ToolError([error.message, error.details, error.hint].filter(Boolean).join(' '));
}

export interface McpOptions {
  name: string;
  instructions: string;
  tools: Tool[];
  supabaseUrl: string;
  anonKey: string;
}

const PATH = '/mcp';
const METADATA = '/.well-known/oauth-protected-resource';
const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26'];

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });

type Id = string | number | null;
const result = (id: Id, value: unknown) => json({ jsonrpc: '2.0', id, result: value });
const failure = (id: Id, code: number, message: string, status = 200, headers?: Record<string, string>) =>
  json({ jsonrpc: '2.0', id, error: { code, message } }, status, headers);

const describe = (t: Tool) => ({
  name: t.name,
  description: t.description,
  inputSchema: zodToJsonSchema(t.input, { $refStrategy: 'none' }),
  annotations: { readOnlyHint: t.kind === 'read', destructiveHint: t.kind === 'delete', openWorldHint: false },
});

/** One line per problem: "values.title.ro: Required". */
export const issues = (e: z.ZodError) => e.issues.map((i) => `${i.path.join('.') || 'arguments'}: ${i.message}`).join('\n');

async function call(t: Tool, args: unknown, ctx: Ctx) {
  const say = (text: string, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError } : {}) });
  const parsed = t.input.strict().safeParse(args ?? {});
  if (!parsed.success) return say(issues(parsed.error), true);
  try {
    return say(JSON.stringify(await t.run(parsed.data, ctx)));
  } catch (e) {
    if (e instanceof ToolError) return say(e.message, true);
    console.error(`mcp ${t.name}:`, e);
    return say('Something went wrong on the server. Check the current state before you try again: the change may have been saved.', true);
  }
}

/** Handles `/mcp` and the OAuth metadata beside it; anything else is a 404. */
export function serveMcp(o: McpOptions): (req: Request) => Promise<Response> {
  return async (req) => {
    const url = new URL(req.url);
    if (url.pathname === METADATA || url.pathname === METADATA + PATH) {
      // `email` only: `openid` would ask Auth for an ID token, which it can't sign with the project's shared secret.
      return json({ resource: url.origin + PATH, resource_name: o.name, authorization_servers: [`${o.supabaseUrl}/auth/v1`], bearer_methods_supported: ['header'], scopes_supported: ['email'] },
        200, { 'Access-Control-Allow-Origin': '*' });
    }
    if (url.pathname !== PATH) return new Response('Not found', { status: 404 });
    if (req.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });

    const signIn = (message: string) =>
      failure(null, -32001, message, 401, { 'WWW-Authenticate': `Bearer resource_metadata="${url.origin}${METADATA}${PATH}"` });
    const token = /^bearer (\S+)$/i.exec(req.headers.get('authorization') ?? '')?.[1];
    if (!token) return signIn('Connect your BrickBot account.');

    let msg: { jsonrpc?: unknown; id?: Id; method?: unknown; params?: Record<string, unknown> };
    try { msg = await req.json(); } catch { return failure(null, -32700, 'Not JSON.', 400); }
    if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return failure(null, -32600, 'Not a JSON-RPC request.', 400);

    const db = createClient(o.supabaseUrl, o.anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    // Checks the token's signature and expiry too: PostgREST refuses a bad one before the function runs.
    const { data, error, status } = await db.rpc('ai_session');
    if (error?.code === '42501' && status === 403) return failure(null, -32001, 'Connect through your assistant\'s sign-in; a browser session does not work here.', 403);
    if (error && status !== 401) { console.error('mcp session:', error.code, error.message); return failure(null, -32603, 'BrickBot\'s database is not answering. Try again in a minute.', 503); }
    const who = data as { email: string; permissions: string[]; verified: boolean } | null;
    if (error || !who?.verified) return signIn('Connect your BrickBot account again.');

    if (msg.id === undefined) return new Response(null, { status: 202 });   // a notification
    const id = msg.id;
    const tools = o.tools.filter((t) => t.needs(who.permissions));
    switch (msg.method) {
      case 'initialize': {
        const asked = String(msg.params?.protocolVersion);
        return result(id, {
          protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
          capabilities: { tools: {} },
          serverInfo: { name: o.name, version: '1.0.0' },
          instructions: `${o.instructions}\nYou act as ${who.email}. Every change is recorded in the history under that email and marked with your provider's name, and that person answers for it: change only what they asked for.${tools.length ? '' : '\nThis account has no access here: a team admin has to give it.'}`,
        });
      }
      case 'ping': return result(id, {});
      case 'tools/list': return result(id, { tools: tools.map(describe) });
      case 'tools/call': {
        const t = tools.find((x) => x.name === msg.params?.name);
        if (!t) return failure(id, -32602, `Unknown tool: ${String(msg.params?.name)}`);
        return result(id, await call(t, msg.params?.arguments, { db, email: who.email, permissions: who.permissions }));
      }
      default: return failure(id, -32601, `Unknown method: ${msg.method}`);
    }
  };
}
