import { useEffect, useMemo, useRef, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { stock } from './index';
import { isLocal, markLocal, markRemote } from './remote';
import type { AddPartInput, BucketChange, Connection, EventQuery, ImportRow, MoveInput, Part, Status, StockEvent } from './types';

/** Query keys. A new screen keeps its own under `['stock', '<name>']`. */
export const keys = {
  session: ['session'] as const,
  parts: ['stock', 'parts'] as const,
  types: ['stock', 'types'] as const,
  events: ['stock', 'events'] as const,
  shipments: ['stock', 'shipments'] as const,
};

export function useSession() {
  return useQuery({ queryKey: keys.session, queryFn: () => stock.getSession(), staleTime: Infinity, retry: false });
}
export const useParts = () => useQuery({ queryKey: keys.parts, queryFn: () => stock.listParts(), staleTime: 30_000 });
/** The shelves already in use, for the Shelf field's suggestions. */
export function useShelves(): string[] {
  const { data } = useParts();
  return useMemo(() => [...new Set((data ?? []).map((p) => p.location).filter((l): l is string => !!l))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })), [data]);
}
export const useTypes = () => useQuery({ queryKey: keys.types, queryFn: () => stock.listTypes(), staleTime: 30_000 });
/** History. `partId` narrows to one part (the part sheet reads its newest line). */
export const useEvents = (opts?: { partId?: number; limit?: number }) =>
  useQuery({ queryKey: [...keys.events, opts?.partId ?? 'all', opts?.limit ?? 50], queryFn: () => stock.listEvents(opts), staleTime: 15_000 });
/** History: pages of 50, newest first, with server-side filters. Realtime refetches the loaded pages. */
export const EVENT_PAGE = 50;
export function useEventFeed(f: Pick<EventQuery, 'actor' | 'verbs' | 'q'>) {
  return useInfiniteQuery({
    queryKey: [...keys.events, 'feed', f.actor ?? '', (f.verbs ?? []).join(','), f.q ?? ''],
    initialPageParam: 0,
    queryFn: ({ pageParam }): Promise<StockEvent[]> => stock.listEvents({ ...f, limit: EVENT_PAGE, offset: pageParam }),
    getNextPageParam: (last, all) => (last.length === EVENT_PAGE ? all.length * EVENT_PAGE : undefined),
    staleTime: 15_000,
  });
}
export const useShipments = () => useQuery({ queryKey: keys.shipments, queryFn: () => stock.listShipments(), staleTime: 30_000 });

/** After any write, the lists the write can touch. Shipments change with imports and batch edits (the next screens), so they refetch too. */
function useRefresh() {
  const qc = useQueryClient();
  return () => Promise.all([keys.parts, keys.types, keys.events, keys.shipments].map((k) => qc.invalidateQueries({ queryKey: k })));
}

export function useAddPart() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: AddPartInput) => stock.addPart(i),
    onSuccess: async (r) => { markLocal([r.partId]); await refresh(); },
  });
}
export function useSetBuckets() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (a: { partId: number; changes: BucketChange[] }) => stock.setBuckets(a.partId, a.changes),
    onSuccess: async (_r, a) => { markLocal([a.partId]); await refresh(); },
    // A stale write: show the newest state again before the member retries.
    onError: () => { void refresh(); },
  });
}
export const MOVE_KEY = ['stock', 'move'];
export function useMovePart() {
  const refresh = useRefresh();
  return useMutation({
    mutationKey: MOVE_KEY,
    mutationFn: (i: MoveInput) => stock.movePart(i),
    onSuccess: async (r) => { markLocal([r.partId, r.toPartId]); await refresh(); },
    onError: () => { void refresh(); },
  });
}
export function useUpdatePart() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (a: { partId: number; name: string; type: string | null; location: string | null }) => stock.updatePart(a.partId, a.name, a.type, a.location),
    onSuccess: async (r, a) => { markLocal([a.partId, r.partId]); await refresh(); },
  });
}
export function useDeletePart() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (partId: number) => stock.deletePart(partId),
    onSuccess: async (_r, id) => { markLocal([id]); await refresh(); },
  });
}
export function useCreateType() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (name: string) => stock.createType(name), onSuccess: () => refresh() });
}

export function useRenameType() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (a: { typeId: number; name: string }) => stock.renameType(a.typeId, a.name), onSuccess: () => refresh() });
}
export function useDeleteType() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (typeId: number) => stock.deleteType(typeId), onSuccess: () => refresh() });
}
export function useImportShipment() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (a: { label: string; rows: ImportRow[] }) => stock.importShipment(a.label, a.rows), onSuccess: () => refresh() });
}
export function useBatchSetStatus() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (a: { batchId: string; status: Status }) => stock.batchSetStatus(a.batchId, a.status),
    onSuccess: () => refresh(),
    onError: () => { void refresh(); },
  });
}
export function useBatchDelete() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (batchId: string) => stock.batchDelete(batchId),
    onSuccess: () => refresh(),
    onError: () => { void refresh(); },
  });
}

const sig = (p: Part) => `${p.name}|${p.typeId}|${p.location ?? ''}|${p.buckets.map((b) => `${b.status}:${b.quantity}`).join(',')}`;

/**
 * One realtime channel for the whole app (mount once, in the Shell). Any change to lots, parts, types or events refetches the
 * lists after 300 ms of quiet, and parts a teammate changed are marked remote (row flash, "Someone else" notice).
 * Returns the connection state for the header lamp.
 */
export function useRealtime(enabled: boolean): Connection {
  const qc = useQueryClient();
  const [conn, setConn] = useState<Connection>('connecting');
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!enabled) return;
    const run = async () => {
      const before = qc.getQueryData<Part[]>(keys.parts);
      await Promise.all([keys.parts, keys.types, keys.events, keys.shipments].map((k) => qc.invalidateQueries({ queryKey: k })));
      const after = qc.getQueryData<Part[]>(keys.parts);
      if (!before || !after) return;
      const was = new Map(before.map((p) => [p.id, sig(p)]));
      markRemote(after.filter((p) => was.get(p.id) !== sig(p) && !isLocal(p.id)).map((p) => p.id));
    };
    const unsub = stock.subscribe(() => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void run(), 300);
    }, (c) => {
      setConn(c);
      // Coming back online: catch up on whatever happened while the channel was down.
      if (c === 'live') void qc.invalidateQueries({ queryKey: ['stock'] });
    });
    return () => { window.clearTimeout(timer.current); unsub(); };
  }, [enabled, qc]);

  return conn;
}
