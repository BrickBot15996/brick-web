import type {
  AddPartInput, AddPartResult, BatchDeleteResult, BatchStatusResult, BucketChange, Connection, CreateTypeResult, DeleteTypeResult, RenameTypeResult, EventQuery, ImportResult, ImportRow, MoveInput, MoveResult, Part, Session, SetBucketsResult,
  Shipment, Status, StockEvent, StockType, UpdatePartResult,
} from './types';

/**
 * Everything Stock reads and writes. Two implementations behind one contract: `live.ts` (Supabase) and `preview.ts`
 * (in-memory sample data, same merge/bucket/move rules). Screens never import an implementation, only `stock` from ./index
 * and the hooks in ./hooks. To add a function, add it here, to both implementations, and a hook.
 *
 * A write that breaks a rule rejects with an Error whose message is safe to show. A stale write rejects with `StaleError`.
 */
export interface StockApi {
  readonly preview: boolean;
  /** The signed-in member, or null when there is no session (the app then sends them to auth). */
  getSession(): Promise<Session | null>;
  signOut(): Promise<void>;

  // reads
  /** Every part with its shelf and its four buckets (`stock_buckets`), unsorted. */
  listParts(): Promise<Part[]>;
  listTypes(): Promise<StockType[]>;
  /** Newest first. `partId` narrows to one part; `limit` defaults to 50; `offset` pages; `actor`, `verbs` and `q` (part name) filter. */
  listEvents(opts?: EventQuery): Promise<StockEvent[]>;
  /** Imported CSV batches, newest first (`stock_shipments()`). */
  listShipments(): Promise<Shipment[]>;

  // writes (each one is a single atomic RPC)
  addPart(input: AddPartInput): Promise<AddPartResult>;
  setBuckets(partId: number, changes: BucketChange[]): Promise<SetBucketsResult>;
  movePart(input: MoveInput): Promise<MoveResult>;
  /** Rename, retype and/or move to another shelf (blank = no shelf). A name+type match merges; the survivor keeps its shelf, or takes this one's if it has none. */
  updatePart(partId: number, name: string, type: string | null, location: string | null): Promise<UpdatePartResult>;
  deletePart(partId: number): Promise<{ pieces: number }>;
  createType(name: string): Promise<CreateTypeResult>;
  renameType(typeId: number, name: string): Promise<RenameTypeResult>;
  /** Parts of the type become untyped; parts that then share a name merge. */
  deleteType(typeId: number): Promise<DeleteTypeResult>;
  /** A parsed CSV as one shipment. All rows are checked first; a bad one rejects with "Row N: …". */
  importShipment(label: string, rows: ImportRow[]): Promise<ImportResult>;
  /** Moves every lot of a shipment to one status. */
  batchSetStatus(batchId: string, status: Status): Promise<BatchStatusResult>;
  /** Removes a shipment and every piece that still belongs to it (including pieces moved elsewhere since). */
  batchDelete(batchId: string): Promise<BatchDeleteResult>;

  /**
   * Calls `onChange` after any change to parts, lots, types or events (by anyone, including this member) and `onStatus`
   * as the channel connects or drops. Returns the unsubscribe function.
   */
  subscribe(onChange: () => void, onStatus: (c: Connection) => void): () => void;
}

/** A write rejected because someone else changed the same bucket first (PT409). Refetch, then let the member retry. */
export class StaleError extends Error {
  readonly stale = true;
}
