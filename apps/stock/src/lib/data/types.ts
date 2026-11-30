/** Who is signed in. Accounts carry only an email (PRODUCT.md). */
export interface Session { email: string; permissions: string[] }

export type Status = 'available' | 'in_use' | 'broken' | 'in_shipment';
/** Display order everywhere: the bar, the sheet, the legend. */
export const STATUSES: Status[] = ['available', 'in_use', 'broken', 'in_shipment'];
export const STATUS_LABEL: Record<Status, string> = { available: 'Available', in_use: 'In use', broken: 'Broken', in_shipment: 'In shipment' };
/** The short word for the legend and the aria label ("1 in shipment" reads better than "1 shipping"). */
export const STATUS_SHORT: Record<Status, string> = { available: 'Available', in_use: 'In use', broken: 'Broken', in_shipment: 'Shipping' };

/** One (status, location) aggregate of a part, summed across shipments. A null location is "no place noted". */
export interface Bucket { status: Status; location: string | null; quantity: number }

/** A row of the `stock_buckets` view: one part with its buckets and total. */
export interface Part {
  id: number;
  name: string;
  typeId: number | null;
  typeName: string | null;
  updatedAt: string;
  buckets: Bucket[];
  total: number;
}

export interface StockType { id: number; name: string; /** How many parts carry it. */ parts: number }

export type EventVerb = 'added' | 'merged' | 'adjusted' | 'moved' | 'edited' | 'deleted' | 'imported' | 'batch_status' | 'batch_deleted' | 'type_created' | 'type_deleted';

/** A row of `stock_events` (append-only history). */
export interface StockEvent {
  id: number;
  at: string;
  actorEmail: string | null;
  verb: EventVerb;
  partId: number | null;
  partName: string | null;
  quantity: number | null;
  fromStatus: Status | null;
  toStatus: Status | null;
  fromLocation: string | null;
  toLocation: string | null;
  batchId: string | null;
  detail: Record<string, unknown>;
}

/** A row of `stock_shipments()`: one imported CSV batch. */
export interface Shipment {
  id: string;
  label: string | null;
  createdAt: string;
  createdByEmail: string | null;
  itemCount: number;
  totalPieces: number;
  firstPart: string | null;
  statuses: Status[];
}

// ───────── inputs and results of the write RPCs ─────────
export interface AddPartInput { name: string; type: string | null; quantity: number; status: Status; location: string | null }
export interface AddPartResult { partId: number; merged: boolean; created: boolean }

/** `expected` is the bucket's quantity the member saw; the server answers PT409 when it differs now. */
export interface BucketChange { status: Status; location: string | null; quantity: number; expected: number }
export interface SetBucketsResult { changed: number; total: number }

export interface MoveInput { partId: number; fromStatus: Status; fromLocation: string | null; quantity: number; toStatus: Status; toLocation: string | null; toType?: string | null }
export interface MoveResult { partId: number; toPartId: number }

/** One parsed CSV row as the `stock_import` RPC takes it. Values stay text; the server validates them again. */
export interface ImportRow { name: string; quantity: string; tag: string; status: string }
export interface ImportResult { batchId: string; imported: number }
export interface BatchStatusResult { /** Lots that changed status. */ updated: number }
export interface BatchDeleteResult { lots: number; pieces: number; parts: number }
export interface DeleteTypeResult { untyped: number; merged: number }

/** What History can narrow by (all optional; `verbs` is any-of). */
export interface EventQuery { partId?: number; limit?: number; offset?: number; actor?: string; verbs?: EventVerb[]; q?: string }

export interface UpdatePartResult { partId: number; merged: boolean }
export interface CreateTypeResult { typeId: number; name: string }

/** What the realtime channel reports (the data layer only says "something changed"). */
export type Connection = 'connecting' | 'live' | 'offline';

export const bucketKey = (b: { status: Status; location: string | null }) => `${b.status}|${b.location ?? ''}`;
