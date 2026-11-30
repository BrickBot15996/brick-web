/**
 * The in-memory implementation of StockApi: sample FTC parts and the same merge / bucket / move rules as the SQL functions
 * (supabase/migrations/20261130130000_stock.sql), close enough to demo every state. None of this ships to production.
 *
 * Preview switches (read from the URL once, kept for the tab): `?fail=save` makes every write fail,
 * `?remote=<partId>` has a "teammate" add one piece to that part four seconds after load (to see the flash and the notice).
 */
import { StaleError } from './api';
import type { StockApi } from './api';
import type {
  Bucket, Connection, EventQuery, EventVerb, Part, Shipment, Status, StockEvent, StockType,
} from './types';
import { STATUSES } from './types';

export const PREVIEW_ME = 'you@brickbot.ro';
const TEAMMATES = ['maria.popescu@brickbot.ro', 'andrei.ionescu@brickbot.ro', 'ioana.dumitru@brickbot.ro'];

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const delay = () => wait(120 + Math.random() * 180);
const iso = (minsAgo: number) => new Date(Date.now() - minsAgo * 60_000).toISOString();
const loc = (p: string | null | undefined): string | null => { const s = (p ?? '').trim(); return s === '' ? null : s; };
const same = (a: string | null, b: string | null) => (a ?? '') === (b ?? '');

function flag(name: string): string | null {
  try {
    const v = new URLSearchParams(location.search).get(name);
    if (v !== null) sessionStorage.setItem(`bb-stock-preview-${name}`, v);
    return sessionStorage.getItem(`bb-stock-preview-${name}`);
  } catch { return null; }
}

interface P { id: number; name: string; typeId: number | null; updatedAt: string; buckets: Bucket[] }

const typeNames = ['Motor', 'Servo', 'Rev Control', 'Misc', 'Hardware'];
const types: { id: number; name: string }[] = typeNames.map((name, i) => ({ id: i + 1, name }));
const typeId = (name: string | null): number | null => {
  const n = (name ?? '').trim();
  if (!n) return null;
  const t = types.find((x) => x.name.toLowerCase() === n.toLowerCase());
  if (!t) throw new Error(`Unknown type "${n}". Valid types: ${types.map((x) => x.name).sort().join(', ')}`);
  return t.id;
};

const A: Status = 'available', U: Status = 'in_use', B: Status = 'broken', S: Status = 'in_shipment';
type Seed = [string, string | null, [Status, string | null, number][]];
const SEED: Seed[] = [
  ['goBILDA 5203 motor 312 RPM', 'Motor', [[A, 'Bin A3', 7], [U, 'Robot 1', 3], [B, 'Bin A3', 1], [S, null, 1]]],
  ['goBILDA 5202 motor 435 RPM', 'Motor', [[A, 'Bin A3', 4], [U, 'Robot 2', 2]]],
  ['REV HD Hex motor', 'Motor', [[A, 'Bin A4', 5], [B, 'Shelf B', 2]]],
  ['Axon Mini+ servo', 'Servo', [[A, 'Bin B1', 4], [U, 'Robot 1', 2], [B, 'Bin B1', 1], [S, null, 1]]],
  ['goBILDA 2000 series torque servo', 'Servo', [[A, 'Bin B2', 6], [U, 'Robot 1', 1]]],
  ['REV smart robot servo', 'Servo', [[A, 'Bin B2', 3]]],
  ['goBILDA continuous rotation servo', 'Servo', [[A, 'Bin B3', 2], [B, 'Bin B3', 2]]],
  ['REV Control Hub', 'Rev Control', [[A, 'Bin C2', 1], [U, 'Robot 1', 1]]],
  ['REV Expansion Hub', 'Rev Control', [[A, 'Bin C2', 2], [U, 'Robot 2', 1]]],
  ['REV 2m distance sensor', 'Rev Control', [[A, 'Bin C4', 4], [U, 'Robot 1', 1], [S, null, 1]]],
  ['REV color sensor V3', 'Rev Control', [[A, 'Bin C4', 3]]],
  ['REV touch sensor', 'Rev Control', [[A, 'Bin C5', 6], [U, 'Robot 1', 2]]],
  ['REV Driver Hub', 'Rev Control', [[A, 'Bin C1', 2], [B, 'Bin C1', 1]]],
  ['Limelight 3A camera', 'Rev Control', [[U, 'Robot 1', 1]]],
  ['M4 × 12 screws', 'Hardware', [[A, 'Bin D4', 380], [U, 'Robot 1', 20]]],
  ['M4 × 8 screws', 'Hardware', [[A, 'Bin D4', 240]]],
  ['M3 × 8 screws', 'Hardware', [[A, 'Bin D3', 150], [U, 'Robot 2', 30]]],
  ['M4 nylock nuts', 'Hardware', [[A, 'Bin D5', 300]]],
  ['8 mm aluminium shaft 100 mm', 'Hardware', [[A, 'Shelf B', 12], [U, 'Robot 1', 4]]],
  ['96 mm mecanum wheel', 'Hardware', [[A, 'Shelf B', 4], [U, 'Robot 1', 4], [B, 'Shelf B', 1]]],
  ['Zip ties 200 mm', 'Misc', [[A, 'Drawer 2', 500]]],
  ['XT30 connector pair', 'Misc', [[A, 'Drawer 1', 24], [S, null, 20]]],
  ['Velcro strap', 'Misc', [[A, 'Drawer 2', 18]]],
  ['Battery 12 V 3000 mAh', 'Misc', [[A, 'Charging shelf', 3], [U, 'Robot 1', 1], [B, 'Charging shelf', 1]]],
  ['Gaffer tape, black', 'Misc', []],
  ['Spare sample part', null, [[A, null, 2]]],
];

let nextPart = 1;
const parts: P[] = SEED.map(([name, t, bs], i) => ({ id: nextPart++, name, typeId: typeId(t), updatedAt: iso(30 + i * 53), buckets: bs.map(([status, location, quantity]) => ({ status, location, quantity })) }));

let nextEvent = 1;
const events: StockEvent[] = [];
function log(verb: EventVerb, p: Partial<StockEvent>, actor = PREVIEW_ME, minsAgo = 0): void {
  events.unshift({
    id: nextEvent++, at: iso(minsAgo), actorEmail: actor, verb, partId: null, partName: null, quantity: null, fromStatus: null, toStatus: null,
    fromLocation: null, toLocation: null, batchId: null, detail: {}, ...p,
  });
}
// History the parts already carry: the newest line of each is what the sheet shows as "Last changed by".
parts.forEach((p, i) => {
  if (i % 3 === 0) log('adjusted', { partId: p.id, partName: p.name, quantity: -1, toStatus: A }, TEAMMATES[i % 3], 40 + i * 41);
  else if (i % 3 === 1) log('moved', { partId: p.id, partName: p.name, quantity: 2, fromStatus: A, toStatus: U, toLocation: 'Robot 1' }, PREVIEW_ME, 120 + i * 37);
  else log('added', { partId: p.id, partName: p.name, quantity: p.buckets.reduce((s, b) => s + b.quantity, 0), toStatus: A }, TEAMMATES[(i + 1) % 3], 900 + i * 90);
});

// Shipments: a lot is the part of a bucket that arrived with an import (the rest of the bucket has no shipment). Moving or
// removing pieces consumes the plain pieces first, then the newest shipment's, and moved pieces keep their shipment (as in SQL).
interface Batch { id: string; label: string | null; createdAt: string; by: string | null; itemCount: number; createdParts: number[] }
interface Lot { batch: string; partId: number; status: Status; location: string | null; quantity: number }
const batches: Batch[] = [
  { id: 'preview-batch-1', label: 'goBILDA order, Nov', createdAt: iso(60 * 24 * 3), by: TEAMMATES[0], itemCount: 5, createdParts: [] },
  { id: 'preview-batch-2', label: 'Sponsor box', createdAt: iso(60 * 24 * 12), by: PREVIEW_ME, itemCount: 5, createdParts: [] },
  { id: 'preview-batch-3', label: 'Hardware restock', createdAt: iso(60 * 24 * 20), by: TEAMMATES[1], itemCount: 3, createdParts: [] },
];
let lots: Lot[] = [];
function addLot(batch: string, partId: number, status: Status, location: string | null, quantity: number): void {
  const l = lots.find((x) => x.batch === batch && x.partId === partId && x.status === status && same(x.location, location));
  if (l) l.quantity += quantity; else lots.push({ batch, partId, status, location, quantity });
}
function seedLot(batch: string, name: string, status: Status, location: string | null, quantity: number): void {
  const p = parts.find((x) => x.name === name);
  if (p) addLot(batch, p.id, status, location, quantity);
}
seedLot('preview-batch-1', 'goBILDA 5203 motor 312 RPM', S, null, 1);
seedLot('preview-batch-1', 'Axon Mini+ servo', S, null, 1);
seedLot('preview-batch-1', 'REV 2m distance sensor', S, null, 1);
seedLot('preview-batch-1', 'XT30 connector pair', S, null, 20);
seedLot('preview-batch-2', 'XT30 connector pair', A, 'Drawer 1', 12);
seedLot('preview-batch-2', 'Zip ties 200 mm', A, 'Drawer 2', 200);
seedLot('preview-batch-2', 'Velcro strap', A, 'Drawer 2', 18);
seedLot('preview-batch-2', 'REV touch sensor', A, 'Bin C5', 4);
seedLot('preview-batch-2', 'M4 nylock nuts', A, 'Bin D5', 100);
seedLot('preview-batch-3', 'M3 × 8 screws', A, 'Bin D3', 50);
seedLot('preview-batch-3', 'M3 × 8 screws', U, 'Robot 2', 10);
seedLot('preview-batch-3', '8 mm aluminium shaft 100 mm', A, 'Shelf B', 6);

const batchTime = (id: string) => batches.find((b) => b.id === id)?.createdAt ?? '';

// More history, so the screen has days to group and a second page to load.
const mins = (d: number, h = 0) => d * 1440 + h * 60;
for (const [id, verb, qty, who, extra] of [
  ['preview-batch-3', 'imported', 66, TEAMMATES[1], { label: 'Hardware restock', rows: 3, created_parts: [] }],
  ['preview-batch-2', 'imported', 334, PREVIEW_ME, { label: 'Sponsor box', rows: 5, created_parts: [] }],
  ['preview-batch-1', 'imported', 23, TEAMMATES[0], { label: 'goBILDA order, Nov', rows: 5, created_parts: [] }],
] as const) {
  const e = { verb: verb as EventVerb, quantity: qty, batchId: id, detail: extra as Record<string, unknown> };
  log(e.verb, e, who, Math.round((Date.now() - new Date(batchTime(id)).getTime()) / 60_000));
}
log('batch_status', { quantity: 334, toStatus: A, batchId: 'preview-batch-2', detail: { label: 'Sponsor box', lots: 5, from: ['in_shipment'] } }, PREVIEW_ME, mins(11, 2));
log('type_created', { detail: { name: 'Hardware' } }, PREVIEW_ME, mins(30));
log('type_deleted', { detail: { name: 'Sensors', untyped: 3, merged: 1 } }, TEAMMATES[2], mins(6, 3));
log('batch_deleted', { quantity: 12, batchId: 'preview-gone', detail: { label: 'Test import', lots: 2, parts_deleted: 1 } }, TEAMMATES[0], mins(8));
log('deleted', { partName: 'Old test part', quantity: 4, detail: { type: 'Misc' } }, TEAMMATES[2], mins(4, 5));
log('edited', { partId: 13, partName: 'REV Driver Hub', detail: { before: { name: 'REV driver hub v1', type: null }, after: { name: 'REV Driver Hub', type: 'Rev Control' } } }, TEAMMATES[0], mins(1, 14));
log('merged', { partId: 13, partName: 'REV Driver Hub', quantity: 3, detail: { from_name: 'Rev Driver hub', reason: 'edit' } }, TEAMMATES[0], mins(2, 2));
log('added', { partId: 14, partName: 'Limelight 3A camera', quantity: 1, toStatus: U, toLocation: 'Robot 1', detail: { type: 'Rev Control', new_part: true } }, PREVIEW_ME, mins(3, 6));
for (let i = 0; i < 34; i++) {
  const p = parts[(i * 7) % parts.length];
  const who = [PREVIEW_ME, ...TEAMMATES][i % 4];
  const age = mins(1 + Math.floor(i / 3), (i * 5) % 20);
  if (i % 3 === 0) log('moved', { partId: p.id, partName: p.name, quantity: 1 + (i % 4), fromStatus: A, toStatus: U, fromLocation: 'Bin A3', toLocation: i % 2 ? 'Robot 1' : 'Robot 2', detail: { merged: true } }, who, age);
  else if (i % 3 === 1) log('adjusted', { partId: p.id, partName: p.name, quantity: i % 2 ? -2 : 3, toStatus: A, toLocation: 'Bin B1', detail: { from: 6, to: i % 2 ? 4 : 9 } }, who, age);
  else log('moved', { partId: p.id, partName: p.name, quantity: 1, fromStatus: U, toStatus: B, fromLocation: 'Robot 1', toLocation: 'Bin B1' }, who, age);
}

// ───────── rules (mirror the SQL) ─────────
const find = (id: number): P => {
  const p = parts.find((x) => x.id === id);
  if (!p) throw new Error('That part is gone. It was reloaded.');
  return p;
};
const qtyOf = (p: P, status: Status, location: string | null) => p.buckets.find((b) => b.status === status && same(b.location, location))?.quantity ?? 0;
const total = (p: P) => p.buckets.reduce((s, b) => s + b.quantity, 0);
const touch = (p: P) => { p.updatedAt = iso(0); };
/** Adds to a bucket; true when the bucket already existed (the SQL's `merged`). */
function put(p: P, status: Status, location: string | null, n: number): boolean {
  const b = p.buckets.find((x) => x.status === status && same(x.location, location));
  touch(p);
  if (b) { b.quantity += n; return true; }
  p.buckets.push({ status, location, quantity: n });
  return false;
}
/** Removes pieces from a bucket without touching shipments (a status change that moves a whole lot along). */
function rawTake(p: P, status: Status, location: string | null, n: number): void {
  const b = p.buckets.find((x) => x.status === status && same(x.location, location));
  if (!b || b.quantity < n) throw new Error('Not enough pieces in that bucket');
  b.quantity -= n;
  if (b.quantity === 0) p.buckets = p.buckets.filter((x) => x !== b);
  touch(p);
}
/** Takes pieces out of a bucket: plain pieces first, then shipment lots, newest shipment first. Returns what came from where. */
function take(p: P, status: Status, location: string | null, n: number): { batch: string | null; n: number }[] {
  const have = qtyOf(p, status, location);
  if (have < n) throw new Error('Not enough pieces in that bucket');
  const here = lots.filter((l) => l.partId === p.id && l.status === status && same(l.location, location))
    .sort((a, b) => batchTime(b.batch).localeCompare(batchTime(a.batch)));
  const plain = have - here.reduce((s, l) => s + l.quantity, 0);
  const out: { batch: string | null; n: number }[] = [];
  let left = n;
  const fromPlain = Math.min(plain, left);
  if (fromPlain > 0) out.push({ batch: null, n: fromPlain });
  left -= fromPlain;
  for (const l of here) {
    if (left <= 0) break;
    const t = Math.min(l.quantity, left);
    l.quantity -= t; left -= t;
    out.push({ batch: l.batch, n: t });
  }
  lots = lots.filter((l) => l.quantity > 0);
  rawTake(p, status, location, n);
  return out;
}
const findPart = (name: string, tid: number | null, except?: number) =>
  parts.find((x) => x.name.toLowerCase() === name.toLowerCase() && x.typeId === tid && x.id !== except);
function mergeInto(src: P, dst: P): void {
  let pieces = 0;
  for (const b of src.buckets) { put(dst, b.status, b.location, b.quantity); pieces += b.quantity; }
  for (const l of lots.filter((x) => x.partId === src.id)) { addLot(l.batch, dst.id, l.status, l.location, l.quantity); l.quantity = 0; }
  lots = lots.filter((l) => l.quantity > 0);
  log('merged', { partId: dst.id, partName: dst.name, quantity: pieces, detail: { from_name: src.name } });
  parts.splice(parts.indexOf(src), 1);
}

// ───────── change feed ─────────
const listeners = new Set<() => void>();
const emit = () => setTimeout(() => listeners.forEach((l) => l()), 40);

function guard(): void {
  if (flag('fail') === 'save') throw new Error('The preview was told to fail this save.');
}

const toPart = (p: P): Part => {
  const buckets = [...p.buckets].sort((a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) || (a.location ?? '').localeCompare(b.location ?? '')).map((b) => ({ ...b }));
  return { id: p.id, name: p.name, typeId: p.typeId, typeName: types.find((t) => t.id === p.typeId)?.name ?? null, updatedAt: p.updatedAt, buckets, total: total(p) };
};

let remoteStarted = false;
function startRemote(): void {
  if (remoteStarted) return;
  remoteStarted = true;
  const id = Number(flag('remote'));
  if (!id) return;
  setTimeout(() => {
    const p = parts.find((x) => x.id === id);
    if (!p) return;
    put(p, A, p.buckets.find((b) => b.status === A)?.location ?? null, 1);
    log('adjusted', { partId: p.id, partName: p.name, quantity: 1, toStatus: A }, TEAMMATES[0]);
    emit();
  }, 4000);
}

export const previewApi: StockApi = {
  preview: true,

  async getSession() { await wait(60); return { email: PREVIEW_ME, permissions: ['stock'] }; },
  async signOut() { location.reload(); },

  async listParts() { await delay(); return parts.map(toPart); },
  async listTypes() {
    await delay();
    return types.map((t): StockType => ({ id: t.id, name: t.name, parts: parts.filter((p) => p.typeId === t.id).length })).sort((a, b) => a.name.localeCompare(b.name));
  },
  async listEvents(opts?: EventQuery) {
    await delay();
    const q = opts?.q?.trim().toLowerCase();
    const from = opts?.offset ?? 0;
    return [...events]
      .sort((a, b) => b.at.localeCompare(a.at) || b.id - a.id)
      .filter((e) => (opts?.partId == null || e.partId === opts.partId) && (!opts?.actor || e.actorEmail === opts.actor)
        && (!opts?.verbs?.length || opts.verbs.includes(e.verb)) && (!q || (e.partName ?? '').toLowerCase().includes(q)))
      .slice(from, from + (opts?.limit ?? 50)).map((e) => ({ ...e }));
  },
  async listShipments() {
    await delay();
    return batches.map((b): Shipment => {
      const ls = lots.filter((l) => l.batch === b.id);
      const names = ls.map((l) => parts.find((p) => p.id === l.partId)?.name).filter((n): n is string => !!n).sort();
      return {
        id: b.id, label: b.label, createdAt: b.createdAt, createdByEmail: b.by, itemCount: b.itemCount,
        totalPieces: ls.reduce((n, l) => n + l.quantity, 0), firstPart: names[0] ?? null, statuses: STATUSES.filter((st) => ls.some((l) => l.status === st)),
      };
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async addPart(input) {
    await delay(); guard();
    const name = input.name.trim();
    if (!name) throw new Error('Name is required');
    if (!Number.isInteger(input.quantity) || input.quantity < 0) throw new Error('Quantity must be a non-negative whole number');
    const tid = typeId(input.type);
    let p = findPart(name, tid);
    const created = !p;
    if (!p) { p = { id: nextPart++, name, typeId: tid, updatedAt: iso(0), buckets: [] }; parts.push(p); }
    let merged = false;
    if (input.quantity > 0) {
      merged = put(p, input.status, loc(input.location), input.quantity);
      log(merged ? 'merged' : 'added', { partId: p.id, partName: p.name, quantity: input.quantity, toStatus: input.status, toLocation: loc(input.location) });
    } else if (created) log('added', { partId: p.id, partName: p.name, quantity: 0, toStatus: input.status });
    emit();
    return { partId: p.id, merged, created };
  },

  async setBuckets(partId, changes) {
    await delay(); guard();
    const p = find(partId);
    let changed = 0;
    for (const c of changes) {
      if (!Number.isInteger(c.quantity) || c.quantity < 0) throw new Error('Quantity must be a non-negative whole number');
      const old = qtyOf(p, c.status, loc(c.location));
      if (c.expected !== old) throw new StaleError('Someone else changed this part. It was reloaded, try again.');
      if (c.quantity === old) continue;
      if (c.quantity > old) put(p, c.status, loc(c.location), c.quantity - old);
      else take(p, c.status, loc(c.location), old - c.quantity);
      changed++;
      log('adjusted', { partId: p.id, partName: p.name, quantity: c.quantity - old, toStatus: c.status, toLocation: loc(c.location), detail: { from: old, to: c.quantity } });
    }
    emit();
    return { changed, total: total(p) };
  },

  async movePart(i) {
    await delay(); guard();
    const p = find(i.partId);
    const from = loc(i.fromLocation), to = loc(i.toLocation);
    const have = qtyOf(p, i.fromStatus, from);
    if (have === 0) throw new Error('That bucket is empty now. It was reloaded.');
    if (!Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > have) throw new Error(`Quantity must be between 1 and ${have}`);
    const tid = i.toType === undefined || i.toType === null ? p.typeId : typeId(i.toType);
    if (tid === p.typeId && i.toStatus === i.fromStatus && same(to, from)) throw new Error('Nothing to move: pick another status, place or type');
    let dst = findPart(p.name, tid) ?? undefined;
    if (!dst) { dst = { id: nextPart++, name: p.name, typeId: tid, updatedAt: iso(0), buckets: [] }; parts.push(dst); }
    for (const t of take(p, i.fromStatus, from, i.quantity)) {
      put(dst, i.toStatus, to, t.n);
      if (t.batch) addLot(t.batch, dst.id, i.toStatus, to, t.n);
    }
    log('moved', { partId: dst.id, partName: p.name, quantity: i.quantity, fromStatus: i.fromStatus, toStatus: i.toStatus, fromLocation: from, toLocation: to });
    emit();
    return { partId: p.id, toPartId: dst.id };
  },

  async updatePart(partId, name, type) {
    await delay(); guard();
    const p = find(partId);
    const n = name.trim();
    if (!n) throw new Error('Name is required');
    const tid = typeId(type);
    const other = findPart(n, tid, partId);
    if (other) { mergeInto(p, other); emit(); return { partId: other.id, merged: true }; }
    if (n !== p.name || tid !== p.typeId) {
      p.name = n; p.typeId = tid; touch(p);
      log('edited', { partId: p.id, partName: n });
    }
    emit();
    return { partId: p.id, merged: false };
  },

  async deletePart(partId) {
    await delay(); guard();
    const p = find(partId);
    const pieces = total(p);
    log('deleted', { partId: null, partName: p.name, quantity: pieces });
    parts.splice(parts.indexOf(p), 1);
    lots = lots.filter((l) => l.partId !== p.id);
    emit();
    return { pieces };
  },

  async createType(name) {
    await delay(); guard();
    const n = name.trim();
    if (!n) throw new Error('Name is required');
    if (types.some((t) => t.name.toLowerCase() === n.toLowerCase())) throw new Error(`Type "${n}" already exists`);
    const t = { id: Math.max(0, ...types.map((x) => x.id)) + 1, name: n };
    types.push(t);
    log('type_created', { detail: { name: n } });
    emit();
    return { typeId: t.id, name: n };
  },

  async deleteType(typeId) {
    await delay(); guard();
    const t = types.find((x) => x.id === typeId);
    if (!t) throw new Error('That type is gone. The list was reloaded.');
    let untyped = 0, merged = 0;
    for (const p of parts.filter((x) => x.typeId === typeId)) {
      const other = parts.find((x) => x !== p && x.typeId === null && x.name.toLowerCase() === p.name.toLowerCase());
      if (other) { mergeInto(p, other); merged++; } else { p.typeId = null; touch(p); untyped++; }
    }
    types.splice(types.indexOf(t), 1);
    log('type_deleted', { detail: { name: t.name, untyped, merged } });
    emit();
    return { untyped, merged };
  },

  async importShipment(label, rows) {
    await delay(); guard();
    if (!rows.length) throw new Error('CSV has no data rows');
    const norm = (v: string) => v.trim().toUpperCase().replace(/[ -]+/g, '_');
    rows.forEach((r, i) => {
      const n = i + 2;
      if (!r.name.trim()) throw new Error(`Row ${n}: NAME is required`);
      if (!/^[0-9]{1,9}$/.test(r.quantity.trim())) throw new Error(`Row ${n}: QTY must be a non-negative integer`);
      if (!['', 'AVAILABLE', 'IN_USE', 'BROKEN', 'IN_SHIPMENT'].includes(norm(r.status))) throw new Error(`Row ${n}: unknown Status "${r.status}"`);
    });
    const clean = label.trim() || null;
    const batch: Batch = { id: `preview-batch-${Date.now().toString(36)}`, label: clean, createdAt: iso(0), by: PREVIEW_ME, itemCount: rows.length, createdParts: [] };
    batches.push(batch);
    let total = 0;
    for (const r of rows) {
      const tag = r.tag.trim() || 'Misc';
      let t = types.find((x) => x.name.toLowerCase() === tag.toLowerCase());
      if (!t) { t = { id: Math.max(0, ...types.map((x) => x.id)) + 1, name: tag }; types.push(t); log('type_created', { detail: { name: tag, via: 'import' } }); }
      const name = r.name.trim();
      let p = findPart(name, t.id);
      if (!p) { p = { id: nextPart++, name, typeId: t.id, updatedAt: iso(0), buckets: [] }; parts.push(p); batch.createdParts.push(p.id); }
      const q = Number(r.quantity.trim());
      if (q > 0) {
        const st = (norm(r.status).toLowerCase() || 'available') as Status;
        put(p, st, null, q); addLot(batch.id, p.id, st, null, q); total += q;
      }
    }
    log('imported', { quantity: total, batchId: batch.id, detail: { label: clean, rows: rows.length, created_parts: batch.createdParts } });
    emit();
    return { batchId: batch.id, imported: rows.length };
  },

  async batchSetStatus(batchId, status) {
    await delay(); guard();
    const b = batches.find((x) => x.id === batchId);
    if (!b) throw new Error('That shipment is gone. The list was reloaded.');
    const from = STATUSES.filter((st) => lots.some((l) => l.batch === batchId && l.status === st));
    let n = 0, pieces = 0;
    for (const l of lots.filter((x) => x.batch === batchId && x.status !== status)) {
      const p = find(l.partId);
      rawTake(p, l.status, l.location, l.quantity);
      put(p, status, l.location, l.quantity);
      l.status = status; n++; pieces += l.quantity;
    }
    const merged: Lot[] = [];
    for (const l of lots) {
      const k = merged.find((x) => x.batch === l.batch && x.partId === l.partId && x.status === l.status && same(x.location, l.location));
      if (k) k.quantity += l.quantity; else merged.push(l);
    }
    lots = merged;
    log('batch_status', { quantity: pieces, toStatus: status, batchId, detail: { label: b.label, lots: n, from } });
    emit();
    return { updated: n };
  },

  async batchDelete(batchId) {
    await delay(); guard();
    const b = batches.find((x) => x.id === batchId);
    if (!b) throw new Error('That shipment is gone. The list was reloaded.');
    const mine = lots.filter((l) => l.batch === batchId);
    const pieces = mine.reduce((s, l) => s + l.quantity, 0);
    for (const l of mine) rawTake(find(l.partId), l.status, l.location, l.quantity);
    lots = lots.filter((l) => l.batch !== batchId);
    let gone = 0;
    for (const id of b.createdParts) {
      const p = parts.find((x) => x.id === id);
      if (p && total(p) === 0) { parts.splice(parts.indexOf(p), 1); gone++; }
    }
    batches.splice(batches.indexOf(b), 1);
    log('batch_deleted', { quantity: pieces, batchId, detail: { label: b.label, lots: mine.length, parts_deleted: gone } });
    emit();
    return { lots: mine.length, pieces, parts: gone };
  },

  subscribe(onChange, onStatus) {
    listeners.add(onChange);
    onStatus('connecting');
    const t = setTimeout(() => onStatus('live' satisfies Connection), 500);
    startRemote();
    return () => { clearTimeout(t); listeners.delete(onChange); };
  },
};
