import { getMySession, signOut } from '@brickbot/supabase';
import type { StockApi } from './api';
import { fail, sb, unwrap } from './live-kit';
import type { Bucket, Connection, EventVerb, Part, Session, Shipment, Status, StockEvent, StockType } from './types';

/** A session that is gone, expired or rejected reads as "no session" (the app sends the visitor to auth). */
function isGone(e: unknown): boolean {
  const x = e as { code?: string; message?: string; name?: string } | null;
  return !!x && (x.code === 'PGRST301' || x.code === 'PGRST303' || /jwt|refresh token|session/i.test(x.message ?? '') || /^Auth/.test(x.name ?? ''));
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const num = (v: unknown): number => (typeof v === 'number' ? v : Number(v ?? 0));

export const liveApi: StockApi = {
  preview: false,

  async getSession(): Promise<Session | null> {
    try {
      const s = await getMySession();
      if (!s || !s.verified) return null;
      return { email: s.email, permissions: s.permissions };
    } catch (e) {
      if (isGone(e)) return null;
      throw e;
    }
  },
  async signOut() {
    try { await signOut(); } catch { /* the local session is cleared either way */ }
    location.href = import.meta.env.VITE_AUTH_URL;
  },

  async listParts() {
    const rows = await unwrap(sb().from('stock_buckets').select('id, name, type_id, type_name, location, updated_at, buckets, total'));
    return rows.map((r): Part => ({
      id: r.id ?? 0,
      name: r.name ?? '',
      typeId: r.type_id,
      typeName: r.type_name,
      location: r.location,
      updatedAt: r.updated_at ?? '',
      total: r.total ?? 0,
      buckets: (Array.isArray(r.buckets) ? r.buckets : []).map((b): Bucket => {
        const o = obj(b);
        return { status: o.status as Status, quantity: num(o.quantity) };
      }),
    }));
  },

  async listTypes() {
    const [types, parts] = await Promise.all([
      unwrap(sb().from('stock_types').select('id, name').order('name')),
      unwrap(sb().from('stock_parts').select('type_id')),
    ]);
    const counts = new Map<number, number>();
    for (const p of parts) if (p.type_id != null) counts.set(p.type_id, (counts.get(p.type_id) ?? 0) + 1);
    return types.map((t): StockType => ({ id: t.id, name: t.name, parts: counts.get(t.id) ?? 0 }));
  },

  async listEvents(opts) {
    const limit = opts?.limit ?? 50, from = opts?.offset ?? 0;
    let f = sb().from('stock_events').select('*');
    if (opts?.partId != null) f = f.eq('part_id', opts.partId);
    if (opts?.actor) f = f.eq('actor_email', opts.actor);
    if (opts?.verbs?.length) f = f.in('verb', opts.verbs);
    // `%`, `_` and `\` are wildcards in ILIKE; the member typed a name, so they are escaped.
    if (opts?.q?.trim()) f = f.ilike('part_name', `%${opts.q.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
    const q = f.order('at', { ascending: false }).order('id', { ascending: false }).range(from, from + limit - 1);
    const rows = await unwrap(q);
    return rows.map((r): StockEvent => ({
      id: r.id, at: r.at, actorEmail: r.actor_email, viaAi: r.via_ai, verb: r.verb as EventVerb, partId: r.part_id, partName: r.part_name,
      quantity: r.quantity, fromStatus: r.from_status, toStatus: r.to_status, fromLocation: r.from_location, toLocation: r.to_location,
      batchId: r.batch_id, detail: obj(r.detail),
    }));
  },

  async listShipments() {
    const rows = await unwrap(sb().rpc('stock_shipments'));
    return rows.map((r): Shipment => ({
      id: r.id, label: r.label, createdAt: r.created_at, createdByEmail: r.created_by_email, itemCount: r.item_count,
      totalPieces: num(r.total_pieces), firstPart: r.first_part, statuses: r.statuses,
    }));
  },

  async addPart(input) {
    const r = obj(await unwrap(sb().rpc('stock_add', {
      p_name: input.name, p_type: input.type as string, p_quantity: input.quantity, p_status: input.status, p_location: input.location as string,
    })));
    return { partId: num(r.part_id), merged: !!r.merged, created: !!r.created };
  },

  async setBuckets(partId, changes) {
    const r = obj(await unwrap(sb().rpc('stock_set_buckets', {
      p_part_id: partId,
      p_changes: changes.map((c) => ({ status: c.status, quantity: c.quantity, expected: c.expected })),
    })));
    return { changed: num(r.changed), total: num(r.total) };
  },

  async movePart(i) {
    const r = obj(await unwrap(sb().rpc('stock_move', {
      p_part_id: i.partId, p_from_status: i.fromStatus, p_quantity: i.quantity, p_to_status: i.toStatus, p_to_type: (i.toType ?? undefined) as string | undefined,
    })));
    return { partId: num(r.part_id), toPartId: num(r.to_part_id) };
  },

  async updatePart(partId, name, type, location) {
    const r = obj(await unwrap(sb().rpc('stock_update_part', { p_part_id: partId, p_name: name, p_type: type as string, p_location: location as string })));
    return { partId: num(r.part_id), merged: !!r.merged };
  },

  async deletePart(partId) {
    const r = obj(await unwrap(sb().rpc('stock_delete_part', { p_part_id: partId })));
    return { pieces: num(r.pieces) };
  },

  async createType(name) {
    const r = obj(await unwrap(sb().rpc('stock_create_type', { p_name: name })));
    return { typeId: num(r.type_id), name: String(r.name ?? name) };
  },

  async renameType(typeId, name) {
    let res;
    try { res = await sb().rpc('stock_rename_type', { p_type_id: typeId, p_name: name }); } catch (e) { return fail({ message: e instanceof Error ? e.message : String(e) }); }
    // PGRST202: the function's migration has not been applied to this database yet.
    if (res.error?.code === 'PGRST202') throw new Error("Renaming isn't switched on yet. Ask a team admin.");
    if (res.error) return fail(res.error);
    const r = obj(res.data);
    return { typeId: num(r.type_id), name: String(r.name ?? name) };
  },

  async deleteType(typeId) {
    const r = obj(await unwrap(sb().rpc('stock_delete_type', { p_type_id: typeId })));
    return { untyped: num(r.untyped), merged: num(r.merged) };
  },

  async importShipment(label, rows) {
    const r = obj(await unwrap(sb().rpc('stock_import', { p_label: label, p_rows: rows.map((x) => ({ name: x.name, quantity: x.quantity, tag: x.tag, status: x.status, location: x.location })) })));
    return { batchId: String(r.batch_id ?? ''), imported: num(r.imported) };
  },

  async batchSetStatus(batchId, status) {
    const r = obj(await unwrap(sb().rpc('stock_batch_set_status', { p_batch_id: batchId, p_status: status })));
    return { updated: num(r.updated) };
  },

  async batchDelete(batchId) {
    const r = obj(await unwrap(sb().rpc('stock_batch_delete', { p_batch_id: batchId })));
    return { lots: num(r.lots), pieces: num(r.pieces), parts: num(r.parts) };
  },

  subscribe(onChange, onStatus) {
    let client;
    try { client = sb(); } catch { onStatus('offline'); return () => {}; }
    onStatus('connecting');
    let ch = client.channel('stock');
    for (const table of ['stock_lots', 'stock_parts', 'stock_types', 'stock_events']) {
      ch = ch.on('postgres_changes', { event: '*', schema: 'public', table }, () => onChange());
    }
    ch.subscribe((s) => {
      const c: Connection = s === 'SUBSCRIBED' ? 'live' : s === 'CLOSED' || s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' ? 'offline' : 'connecting';
      onStatus(c);
    });
    return () => { void client.removeChannel(ch); };
  },
};

// `fail` is re-exported so the next screens' live code can map errors the same way.
export { fail };
