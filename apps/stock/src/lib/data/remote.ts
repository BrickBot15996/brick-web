import { useSyncExternalStore } from 'react';

/**
 * Which parts a teammate changed, for the one-time flash on a row and the "Someone else just changed this part" notice.
 * The realtime handler compares the list before and after a refetch; parts this member just changed themselves are
 * marked with `markLocal` first so they never count as remote.
 */
const LOCAL_WINDOW = 6000;
const local = new Map<number, number>();
const remote = new Map<number, number>();
const subs = new Set<() => void>();
let version = 0;
const bump = () => { version++; subs.forEach((s) => s()); };

export function markLocal(ids: Iterable<number>): void {
  const now = Date.now();
  for (const id of ids) local.set(id, now);
}
export const isLocal = (id: number): boolean => Date.now() - (local.get(id) ?? 0) < LOCAL_WINDOW;
export function markRemote(ids: number[]): void {
  if (!ids.length) return;
  const now = Date.now();
  for (const id of ids) remote.set(id, now);
  bump();
}

/** When a teammate last changed this part (ms epoch), 0 if not since the page loaded. Re-renders on change. */
export function useRemoteChangedAt(id: number | null): number {
  useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => version);
  return id == null ? 0 : remote.get(id) ?? 0;
}
