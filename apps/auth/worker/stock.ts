/**
 * Stock's MCP server, https://stock.brickbot.ro/mcp (docs/backend.md "AI assistants"). It runs only for the paths in
 * wrangler.jsonc `run_worker_first`; the app itself stays plain static assets. Each tool is one `stock_*` database
 * function, which checks the values, merges, and writes the history.
 */
import { must, serveMcp, tool, ToolError } from '@brickbot/mcp';
import { z } from 'zod';

declare const __SUPABASE_URL__: string;
declare const __SUPABASE_ANON_KEY__: string;

const needs = (p: string[]) => p.includes('stock');
const status = z.enum(['available', 'in_use', 'broken', 'in_shipment']);
const partId = z.number().int().describe('Part id from stock_list_parts.');
const typeId = z.number().int().describe('Type id from stock_list_types.');
const batchId = z.string().uuid().describe('Shipment id from stock_list_shipments.');
const like = (s: string) => `%${s.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

const tools = [
  tool({
    name: 'stock_list_parts', kind: 'read', needs,
    description: 'Lists parts with their type, shelf (`location`) and how many pieces are in each status. Search before you add or change anything: part names must match exactly.',
    input: z.object({
      search: z.string().optional().describe('Part of the name.'),
      type: z.string().optional().describe('Exact type name, e.g. "Servo".'),
      limit: z.number().int().min(1).max(1000).default(200),
      offset: z.number().int().min(0).default(0),
    }),
    async run(a, { db }) {
      let q = db.from('stock_buckets').select('id, name, type_name, location, buckets, total, updated_at', { count: 'exact' });
      if (a.search) q = q.ilike('name', like(a.search));
      if (a.type) q = q.ilike('type_name', a.type.replace(/[\\%_]/g, (c) => `\\${c}`));
      const res = await q.order('name').order('id').range(a.offset, a.offset + a.limit - 1);
      return { parts: await must(Promise.resolve(res)), matching: res.count };
    },
  }),
  tool({
    name: 'stock_list_types', kind: 'read', needs, description: 'Lists the part types.', input: z.object({}),
    run: (_a, { db }) => must(db.from('stock_types').select('id, name').order('name')),
  }),
  tool({
    name: 'stock_list_shipments', kind: 'read', needs, description: 'Lists shipments (CSV imports), newest first.', input: z.object({}),
    run: (_a, { db }) => must(db.rpc('stock_shipments')),
  }),
  tool({
    name: 'stock_history', kind: 'read', needs,
    description: 'Who changed what, newest first. `via_ai` is true when an AI assistant made the change for that member.',
    input: z.object({ part_id: partId.optional(), limit: z.number().int().min(1).max(200).default(50) }),
    run(a, { db }) {
      let q = db.from('stock_events').select('at, actor_email, via_ai, verb, part_id, part_name, quantity, from_status, to_status, from_location, to_location, detail');
      if (a.part_id !== undefined) q = q.eq('part_id', a.part_id);
      return must(q.order('at', { ascending: false }).order('id', { ascending: false }).limit(a.limit));
    },
  }),
  tool({
    name: 'stock_add', needs,
    description: 'Adds pieces of a part, creating the part if there is none with that name and type. To correct a count, use stock_set_counts instead.',
    input: z.object({
      name: z.string(), type: z.string().nullable().default(null).describe('An existing type name, or null for none.'),
      quantity: z.number().int().min(0), status: status.default('available'),
      shelf: z.string().nullable().default(null).describe('Used only if the part has no shelf yet.'),
    }),
    run: (a, { db }) => must(db.rpc('stock_add', { p_name: a.name, p_type: a.type, p_quantity: a.quantity, p_status: a.status, p_location: a.shelf })),
  }),
  tool({
    name: 'stock_set_counts', needs,
    description: 'Sets the total pieces of a part in one or more statuses, after a recount. Fails if someone changed the count since you read it.',
    input: z.object({
      part_id: partId,
      counts: z.array(z.object({ status, quantity: z.number().int().min(0).describe('The new total.'), expected: z.number().int().min(0).describe('The total you read.') })).min(1),
    }),
    run: (a, { db }) => must(db.rpc('stock_set_buckets', { p_part_id: a.part_id, p_changes: a.counts })),
  }),
  tool({
    name: 'stock_move', needs,
    description: 'Moves pieces of a part to another status: taken (available to in_use), returned, broken, arrived (in_shipment to available).',
    input: z.object({ part_id: partId, from_status: status, to_status: status, quantity: z.number().int().min(1) }),
    run: (a, { db }) => must(db.rpc('stock_move', { p_part_id: a.part_id, p_from_status: a.from_status, p_quantity: a.quantity, p_to_status: a.to_status })),
  }),
  tool({
    name: 'stock_update_part', needs,
    description: 'Changes a part\'s name, type or shelf. Send only what changes. If another part already has that name and type, the two are merged for good.',
    input: z.object({
      part_id: partId, name: z.string().optional(), type: z.string().nullable().optional().describe('An existing type name, or null for none.'),
      shelf: z.string().nullable().optional().describe('null clears it.'),
    }),
    async run(a, { db }) {
      const now = await must(db.from('stock_buckets').select('name, type_name, location').eq('id', a.part_id).maybeSingle());
      if (!now) throw new ToolError('There is no part with that id.');
      return must(db.rpc('stock_update_part', {
        p_part_id: a.part_id, p_name: a.name ?? now.name, p_type: a.type === undefined ? now.type_name : a.type, p_location: a.shelf === undefined ? now.location : a.shelf,
      }));
    },
  }),
  tool({
    name: 'stock_delete_part', kind: 'delete', needs, description: 'Deletes a part and all its pieces. Cannot be undone.', input: z.object({ part_id: partId }),
    run: (a, { db }) => must(db.rpc('stock_delete_part', { p_part_id: a.part_id })),
  }),
  tool({
    name: 'stock_create_type', needs, description: 'Adds a part type.', input: z.object({ name: z.string() }),
    run: (a, { db }) => must(db.rpc('stock_create_type', { p_name: a.name })),
  }),
  tool({
    name: 'stock_rename_type', needs, description: 'Renames a part type.', input: z.object({ type_id: typeId, name: z.string() }),
    run: (a, { db }) => must(db.rpc('stock_rename_type', { p_type_id: a.type_id, p_name: a.name })),
  }),
  tool({
    name: 'stock_delete_type', kind: 'delete', needs, input: z.object({ type_id: typeId }),
    description: 'Deletes a part type. Its parts stay, with no type; one that then has the same name as another part with no type is merged into it.',
    run: (a, { db }) => must(db.rpc('stock_delete_type', { p_type_id: a.type_id })),
  }),
  tool({
    name: 'stock_import_shipment', needs,
    description: 'Records an order as one shipment: many parts at once, all or nothing. Use status in_shipment while it is on its way.',
    input: z.object({
      label: z.string().describe('What the shipment is called, e.g. "goBILDA, January".'),
      rows: z.array(z.object({
        name: z.string(), quantity: z.number().int().min(0), type: z.string().optional().describe('Created if it does not exist. Misc when left out.'),
        status: status.optional(), shelf: z.string().optional(),
      })).min(1).max(1000),
    }),
    run: (a, { db }) => must(db.rpc('stock_import', {
      p_label: a.label, p_rows: a.rows.map((r) => ({ name: r.name, quantity: r.quantity, tag: r.type, status: r.status, location: r.shelf })),
    })),
  }),
  tool({
    name: 'stock_set_shipment_status', needs, description: 'Moves every piece of a shipment to one status, e.g. available when it arrives.',
    input: z.object({ shipment_id: batchId, status }),
    run: (a, { db }) => must(db.rpc('stock_batch_set_status', { p_batch_id: a.shipment_id, p_status: a.status })),
  }),
  tool({
    name: 'stock_delete_shipment', kind: 'delete', needs, input: z.object({ shipment_id: batchId }),
    description: 'Deletes a shipment with all its pieces, and the parts it created that are then empty. Cannot be undone.',
    run: (a, { db }) => must(db.rpc('stock_batch_delete', { p_batch_id: a.shipment_id })),
  }),
];

export default {
  fetch: serveMcp({
    name: 'BrickBot Stock', tools, supabaseUrl: __SUPABASE_URL__, anonKey: __SUPABASE_ANON_KEY__,
    instructions: 'The parts inventory of BrickBot, a robotics team. A part has a name, an optional type and one shelf; its pieces are available, in_use, broken or in_shipment. Changes are live at once.',
  }),
};
