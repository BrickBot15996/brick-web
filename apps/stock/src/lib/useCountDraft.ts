import { useEffect, useRef, useState } from 'react';
import { useBlocker } from '@tanstack/react-router';
import { STATUSES } from './data';
import type { BucketChange, Part, Status } from './data';
import { useSetBuckets } from './data/hooks';
import { useRemoteChangedAt } from './data/remote';
import { useToast } from './toast';

export type Counts = Record<Status, number>;
export const countsOf = (part?: Part): Counts => {
  const c: Counts = { available: 0, in_use: 0, broken: 0, in_shipment: 0 };
  for (const b of part?.buckets ?? []) c[b.status] += b.quantity;
  return c;
};

/** `base` is what the member saw at their first change (null until then), so a teammate's change in between is caught. */
interface Draft { id: number; base: Counts | null; edits: Partial<Counts>; since: number }

/**
 * A recount of one part: counts staged locally and sent by Save as one `stock_set_buckets` with what the member saw as
 * `expected`. It lives above the sheet and panel, so it survives a resize, and it holds every way of leaving (another part,
 * another screen, Back, closing the tab) while it has unsaved changes.
 */
export function useCountDraft(part: Part | undefined) {
  const toast = useToast();
  const mutation = useSetBuckets();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const mine = draft && draft.id === part?.id ? draft : null;
  const server = countsOf(part);
  const base = mine?.base ?? server;
  const counts: Counts = { ...base, ...mine?.edits };
  const changed = STATUSES.filter((s) => counts[s] !== base[s]);
  const dirty = changed.length > 0;
  const remoteAt = useRemoteChangedAt(part?.id ?? null);

  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const blocker = useBlocker({
    // Only leaving the page loses the draft; search and filters change the query alone.
    shouldBlockFn: ({ current, next }) => dirtyRef.current && current.pathname !== next.pathname,
    enableBeforeUnload: () => dirtyRef.current,
    withResolver: true,
  });

  const discard = () => { dirtyRef.current = false; setDraft(null); setError(''); };
  useEffect(() => { setDraft(null); setError(''); }, [part?.id]);

  /** Moves a count by `delta` from whatever it is now (so quick taps add up), or to an absolute `to`. */
  const set = (status: Status, change: { delta: number } | { to: number }) => {
    setError('');
    setDraft((d) => {
      if (!d) return d;
      const from = d.base ?? server;
      const v = Math.max(0, 'to' in change ? change.to : (d.edits[status] ?? from[status]) + change.delta);
      const edits = { ...d.edits };
      if (v === from[status]) delete edits[status]; else edits[status] = v;
      const any = Object.keys(edits).length > 0;
      return { ...d, edits, base: any ? from : null, since: any ? d.since || Date.now() : 0 };
    });
  };

  async function save(): Promise<boolean> {
    if (!part || !dirty || mutation.isPending) return false;
    const partId = part.id;
    const changes: BucketChange[] = changed.map((s) => ({ status: s, quantity: counts[s], expected: base[s] }));
    const inverse: BucketChange[] = changed.map((s) => ({ status: s, quantity: base[s], expected: counts[s] }));
    setError('');
    try {
      await mutation.mutateAsync({ partId, changes });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
      // A stale write is refetched by the mutation; start over from the newest counts.
      if ((e as { stale?: boolean }).stale) setDraft({ id: partId, base: null, edits: {}, since: 0 });
      return false;
    }
    discard();
    toast({
      message: `Saved the new counts of ${part.name}`,
      action: {
        label: 'Undo',
        run: () => void mutation.mutateAsync({ partId, changes: inverse }).then(() => toast({ message: 'Undone' }), (e: Error) => toast({ message: e.message })),
      },
    });
    return true;
  }

  return {
    correcting: !!mine,
    base, counts, changed, dirty, error,
    saving: mutation.isPending,
    stale: dirty && remoteAt > (mine?.since ?? 0),
    start: () => { if (part) setDraft({ id: part.id, base: null, edits: {}, since: 0 }); },
    set, discard, save,
    /** Set while a navigation is held because of unsaved counts. */
    leaving: blocker.status === 'blocked' ? blocker : null,
  };
}

export type CountDraft = ReturnType<typeof useCountDraft>;
