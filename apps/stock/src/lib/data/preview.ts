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
  Bucket, Connection, EventVerb, Part, Shipment, Status, StockEvent, StockType,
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

const shipments: Shipment[] = [
  { id: 'preview-batch-1', label: 'goBILDA order, Nov', createdAt: iso(60 * 24 * 3), createdByEmail: TEAMMATES[0], itemCount: 3, totalPieces: 22, firstPart: 'REV 2m distance sensor', statuses: ['in_shipment'] },
  { id: 'preview-batch-2', label: 'Sponsor box', createdAt: iso(60 * 24 * 12), createdByEmail: PREVIEW_ME, itemCount: 5, totalPieces: 48, firstPart: 'XT30 connector pair', statuses: ['available'] },
];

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
function take(p: P, status: Status, location: string | null, n: number): void {
  const b = p.buckets.find((x) => x.status === status && same(x.location, location));
  if (!b || b.quantity < n) throw new Error('Not enough pieces in that bucket');
  b.quantity -= n;
  if (b.quantity === 0) p.buckets = p.buckets.filter((x) => x !== b);
  touch(p);
}
const findPart = (name: string, tid: number | null, except?: number) =>
  parts.find((x) => x.name.toLowerCase() === name.toLowerCase() && x.typeId === tid && x.id !== except);
function mergeInto(src: P, dst: P): void {
  let pieces = 0;
  for (const b of src.buckets) { put(dst, b.status, b.location, b.quantity); pieces += b.quantity; }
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
  async listEvents(opts) {
    await delay();
    return events.filter((e) => opts?.partId == null || e.partId === opts.partId).slice(0, opts?.limit ?? 50).map((e) => ({ ...e }));
  },
  async listShipments() { await delay(); return shipments.map((s) => ({ ...s })); },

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
    take(p, i.fromStatus, from, i.quantity);
    put(dst, i.toStatus, to, i.quantity);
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

  subscribe(onChange, onStatus) {
    listeners.add(onChange);
    onStatus('connecting');
    const t = setTimeout(() => onStatus('live' satisfies Connection), 500);
    startRemote();
    return () => { clearTimeout(t); listeners.delete(onChange); };
  },
};
