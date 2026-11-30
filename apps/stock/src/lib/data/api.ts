import type {
  AddPartInput, AddPartResult, BucketChange, Connection, CreateTypeResult, MoveInput, MoveResult, Part, Session, SetBucketsResult,
  Shipment, StockEvent, StockType, UpdatePartResult,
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
  /** Every part with its buckets (`stock_buckets`), unsorted. */
  listParts(): Promise<Part[]>;
  listTypes(): Promise<StockType[]>;
  /** Newest first. `partId` narrows to one part; `limit` defaults to 50. */
  listEvents(opts?: { partId?: number; limit?: number }): Promise<StockEvent[]>;
  /** Imported CSV batches, newest first (`stock_shipments()`). */
  listShipments(): Promise<Shipment[]>;

  // writes (each one is a single atomic RPC)
  addPart(input: AddPartInput): Promise<AddPartResult>;
  setBuckets(partId: number, changes: BucketChange[]): Promise<SetBucketsResult>;
  movePart(input: MoveInput): Promise<MoveResult>;
  updatePart(partId: number, name: string, type: string | null): Promise<UpdatePartResult>;
  deletePart(partId: number): Promise<{ pieces: number }>;
  createType(name: string): Promise<CreateTypeResult>;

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
