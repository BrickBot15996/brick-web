/**
 * The CMS's MCP server, https://cms.brickbot.ro/mcp (docs/backend.md "AI assistants"). It runs only for the paths in
 * wrangler.jsonc `run_worker_first`; the app itself stays plain static assets.
 */
import { issues, must, serveMcp, tool, ToolError, type Ctx } from '@brickbot/mcp';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { issueSentences, publishIssues } from '../src/modules/blog/data/rules';
import { destinationError, reservedReason, slugShapeError } from '../src/modules/short-urls/reserved';
import { bodyProblem, missingLanguage } from './rules';
import { fieldsOf, keyOf, TABLES, writable, type Table } from './tables';

declare const __SUPABASE_URL__: string;
declare const __SUPABASE_ANON_KEY__: string;

type Row = Record<string, unknown>;
const needs = (p: string[]) => p.some((x) => x.startsWith('cms.'));
const allowed = (t: Table, p: string[]) => (t.permission === 'any' ? needs(p) : p.includes(t.permission));

const table = z.enum(Object.keys(TABLES) as [string, ...string[]]);
const rowId = z.string().describe('The row\'s id as cms_list shows it in `_id`. For a single-row table, "1".');

function open(name: string, ctx: Ctx): Table {
  const t = TABLES[name];
  if (!allowed(t, ctx.permissions)) throw new ToolError(`This account cannot open ${name}.`);
  return t;
}
const idOf = (t: Table, r: Row) => keyOf(t).map((k) => r[k]).join('/');
/** "decode/ROCMPBUH" -> { season_id: 'decode', code: 'ROCMPBUH' } */
function match(t: Table, id: string): Row {
  const keys = keyOf(t), parts = keys.length > 1 ? id.split('/') : [id];
  if (parts.length !== keys.length || parts.some((x) => !x)) throw new ToolError(`The id looks like ${keys.join('/')}.`);
  return Object.fromEntries(keys.map((k, i) => [k, parts[i]]));
}
const read = async (name: string, t: Table, id: string, { db }: Ctx): Promise<Row> => {
  const row = await must(db.from(name).select(fieldsOf(t).join(',')).match(match(t, id)).maybeSingle());
  if (!row) throw new ToolError(`There is no row ${id} in ${name}.`);
  return row as unknown as Row;
};
const labelOf = (t: Table, r: Row) => {
  const v = r.title ?? r.name ?? r.question ?? r.text ?? r.caption;
  const text = v && typeof v === 'object' ? (v as Row).en : v;
  return t.rows === 'one' ? `the ${t.noun}` : typeof text === 'string' && text.trim() ? text : t.noun === 'short link' ? `/${r.slug}` : idOf(t, r);
};

/** The line in the CMS's "Latest changes". The audit log writes itself. */
async function note(ctx: Ctx, action: string, t: Table, r: Row, href = t.href(idOf(t, r))) {
  const { error } = await ctx.db.from('activity').insert({ action: t.rows === 'one' ? action : `${action} ${t.noun}`, target_label: labelOf(t, r), module: t.module, href });
  if (error) console.warn('mcp activity:', error.message);
}

/** The CMS's own rules, on the values being saved (`now` is the saved row, when there is one). Returns what to write. */
function check(name: string, values: Row, now: Row | null): Row {
  if (name !== 'blog_posts') {
    const missing = missingLanguage(values);
    if (missing.length) throw new ToolError(`Everything on the site is in English and Romanian. Still empty: ${missing.join(', ')}.`);
  }
  if (name === 'short_urls') {
    const row = { ...now, ...values };
    const slug = String(row.slug ?? '');
    const e = slugShapeError(slug) ?? reservedReason(slug) ?? destinationError(String(row.url ?? ''), slug);
    if (e) throw new ToolError(e);
  }
  if (name !== 'blog_posts') return values;

  const body = values.body as Record<'en' | 'ro', Parameters<typeof bodyProblem>[0]> | undefined;
  for (const l of ['en', 'ro'] as const) { const p = body && bodyProblem(body[l]); if (p) throw new ToolError(`body.${l}: ${p}`); }
  const none = { en: '', ro: '' };
  const post = { title: none, excerpt: none, topics: [], body: { en: null, ro: null }, status: 'draft', ...now, ...values } as unknown as Parameters<typeof publishIssues>[0] & Row;
  if (post.status !== 'draft') {
    const s = issueSentences(publishIssues(post));
    if (post.status === 'scheduled' && !post.publish_at) s.push('Say when it should go live (publish_at).');
    if (s.length) throw new ToolError(`It can't go live yet. ${s.join(' ')}`);
  }
  return { ...values, published_at: post.status === 'published' ? now?.published_at ?? new Date().toISOString() : null };
}

const tools = [
  tool({
    name: 'cms_describe', kind: 'read', needs,
    description: 'What can be edited. With no table: every table this account can open. With one: its fields as JSON Schema. Read a table\'s fields before the first cms_save to it.',
    input: z.object({ table: table.optional() }),
    async run(a, ctx) {
      if (!a.table) return Object.fromEntries(Object.entries(TABLES).filter(([, t]) => allowed(t, ctx.permissions)).map(([k, t]) => [k, t.about]));
      const t = open(a.table, ctx);
      const shape = (adding: boolean) => zodToJsonSchema(writable(t, adding), { $refStrategy: 'none' });
      return {
        about: t.about, id: keyOf(t).join('/'), read_only: t.locked,
        ...(t.rows === 'read' ? { fields: fieldsOf(t) } : { change: shape(false), ...(t.rows ? {} : { add: shape(true) }) }),
      };
    },
  }),
  tool({
    name: 'cms_list', kind: 'read', needs,
    description: 'Lists rows of a table. `body` of blog posts is left out; read one with cms_get. Texts are { en, ro }.',
    input: z.object({
      table, where: z.record(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional().describe('Fields that must equal a value, e.g. {"season_id":"decode"}.'),
      limit: z.number().int().min(1).max(200).default(50), offset: z.number().int().min(0).default(0),
    }),
    async run(a, ctx) {
      const t = open(a.table, ctx), fields = fieldsOf(t).filter((f) => a.table !== 'blog_posts' || f !== 'body');
      let q = ctx.db.from(a.table).select(fields.join(','), { count: 'exact' });
      for (const [k, v] of Object.entries(a.where ?? {})) {
        if (!fields.includes(k)) throw new ToolError(`${a.table} has no field ${k}. It has: ${fields.join(', ')}.`);
        q = v === null ? q.is(k, null) : q.eq(k, v);
      }
      const order = t.order ?? (fields.includes('sort') ? 'sort' : keyOf(t)[0]);
      for (const k of [order, ...keyOf(t)]) q = q.order(k, { ascending: !/_at$|_year$/.test(k) });
      const res = await q.range(a.offset, a.offset + a.limit - 1);
      const rows = (await must(Promise.resolve(res))) as unknown as Row[];
      return { rows: rows.map((r) => ({ _id: idOf(t, r), ...r })), matching: res.count };
    },
  }),
  tool({
    name: 'cms_get', kind: 'read', needs, description: 'Reads one row with every field.', input: z.object({ table, id: rowId }),
    run: async (a, ctx) => read(a.table, open(a.table, ctx), a.id, ctx),
  }),
  tool({
    name: 'cms_save', needs,
    description: 'Changes a row (`id` given; send only the fields that change, each one whole) or adds one (no `id`). Website and linktree text goes live only after a publish. Write Romanian with its diacritics.',
    input: z.object({ table, id: rowId.optional(), values: z.record(z.unknown()) }),
    async run(a, ctx) {
      const t = open(a.table, ctx), adding = a.id === undefined;
      if (t.rows === 'read') throw new ToolError(`${a.table} cannot be changed here.`);
      if (adding && t.rows) throw new ToolError(`Rows cannot be added to ${a.table}. Give the id of the one to change.`);
      const parsed = writable(t, adding).safeParse(a.values);
      if (!parsed.success) throw new ToolError(issues(parsed.error));
      if (!Object.keys(parsed.data).length) throw new ToolError('There is nothing to save.');
      const now = adding ? null : await read(a.table, t, a.id!, ctx);
      const values = check(a.table, parsed.data, now);

      // Only one season is current; the database swaps them together.
      const makeCurrent = a.table === 'seasons' && values.current === true && now?.current !== true;
      if (makeCurrent) delete values.current;

      const { db } = ctx, back = fieldsOf(t).join(',');
      let row = now as Row;
      if (adding) {
        if (t.id === 'slug') values.id = values.slug;
        if ('sort' in t.schema.shape && values.sort === undefined) {
          const last = await must(db.from(a.table).select('sort').order('sort', { ascending: false }).limit(1));
          values.sort = ((last?.[0]?.sort as number | undefined) ?? -1) + 1;
        }
        row = (await must(db.from(a.table).insert(values).select(back).single())) as unknown as Row;
      } else if (Object.keys(values).length) {
        const saved = await must(db.from(a.table).update(values).match(match(t, a.id!)).select(back).maybeSingle());
        if (!saved) throw new ToolError(`Nothing was saved: ${a.id} is gone from ${a.table}.`);
        row = saved as unknown as Row;
      }
      if (makeCurrent) { await must(db.rpc('set_current_season', { p_id: row.id })); row = { ...row, current: true }; }
      const live = a.table === 'blog_posts' && row.status !== (now?.status ?? 'draft');
      await note(ctx, live ? (row.status === 'published' ? 'published' : row.status === 'scheduled' ? 'scheduled' : 'moved to drafts:') : adding ? 'added' : 'edited', t, row);
      return { _id: idOf(t, row), ...row };
    },
  }),
  tool({
    name: 'cms_delete', kind: 'delete', needs,
    description: 'Deletes a row for good. Deleting a season also deletes its events, awards and deck. Ask the person first unless they named this exact row.',
    input: z.object({ table, id: rowId }),
    async run(a, ctx) {
      const t = open(a.table, ctx);
      if (t.rows) throw new ToolError(`Rows of ${a.table} cannot be deleted here.`);
      const row = await read(a.table, t, a.id, ctx);
      const gone = await must(ctx.db.from(a.table).delete().match(match(t, a.id)).select(keyOf(t).join(',')));
      if (!gone?.length) throw new ToolError('Nothing was deleted.');
      await note(ctx, 'deleted', t, row, t.href('').replace(/\/$|\?.*$/, '') || '/');
      return { deleted: a.id };
    },
  }),
  tool({
    name: 'cms_history', kind: 'read', needs,
    description: 'The latest changes in the CMS, newest first. `via_ai` is true when an AI assistant made the change for that member.',
    input: z.object({ limit: z.number().int().min(1).max(200).default(40) }),
    run: (a, { db }) => must(db.from('activity').select('at, actor_email, via_ai, action, target_label, detail, module').order('at', { ascending: false }).limit(a.limit)),
  }),
  tool({
    name: 'cms_publish_status', kind: 'read', needs, input: z.object({}),
    description: 'Whether a publish is running, when the last one finished, and how many saved changes wait for each site.',
    run: (_a, { db }) => must(db.rpc('publish_status')),
  }),
  tool({
    name: 'cms_publish', needs,
    description: 'Puts every saved change live on the chosen public sites, including changes other people saved. Takes 1 to 2 minutes. Only when the person asked to publish.',
    input: z.object({ targets: z.array(z.enum(['website', 'links', 'donate'])).min(1) }),
    async run(a, { db }) {
      const { data, error } = await db.functions.invoke('publish', { body: { action: 'start', targets: a.targets } });
      if (!error) return data;
      const reason = error.context instanceof Response ? (await error.context.json().catch(() => null))?.error?.message : null;
      throw new ToolError(typeof reason === 'string' ? reason : 'The publish could not be started. Check cms_publish_status before trying again.');
    },
  }),
];

export default {
  fetch: serveMcp({
    name: 'BrickBot CMS', tools, supabaseUrl: __SUPABASE_URL__, anonKey: __SUPABASE_ANON_KEY__,
    instructions: 'The content of BrickBot\'s website (brickbot.ro, English and Romanian), linktree and donation site. BrickBot is a school robotics team. Start with cms_describe. Saving does not publish.',
  }),
};
