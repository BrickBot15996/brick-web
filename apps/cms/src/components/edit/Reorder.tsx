import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@brickbot/ui';
import { reorderQueue } from './reorder-queue';

/**
 * The order of a list that saves itself as it changes. `ids` is the stored order; the local one wins until the last save
 * is done, and a failed save puts back the last order that did save.
 */
export function useReorder(ids: string[], save: (ids: string[]) => Promise<unknown>) {
  const [local, setLocal] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const [queue] = useState(() => reorderQueue((o) => saveRef.current(o), (saved, failed) => {
    setSaving(false);
    if (failed) { setLocal(saved); setError('Couldn’t save the new order. Try again.'); }
  }));
  const stored = ids.join(' ');
  useEffect(() => { if (!queue.busy()) setLocal(null); }, [stored, queue]);

  // Items added or removed since the local order was made: the stored list is the truth.
  const fits = local !== null && local.length === ids.length && local.every((id) => ids.includes(id));
  const order = fits ? local : ids;
  const current = useRef(order);
  current.current = order;

  const move = (from: number, to: number) => {
    const next = [...current.current];
    if (from === to || from < 0 || from >= next.length || to < 0 || to >= next.length) return;
    next.splice(to, 0, ...next.splice(from, 1));
    current.current = next;
    setLocal(next);
    setError(null);
    setSaving(true);
    queue.push(next);
  };

  return { ids: order, move, saving, error };
}

/**
 * One row of a list being reordered: what it is, then "To top", up and down. Focus stays on the arrow that was pressed
 * (or the other one at an end). Put it in a <ul> and key it by the item's id.
 */
export function ReorderRow({ name, index, count, onMove, children }: {
  /** The item's name, for the buttons' labels. */
  name: string; index: number; count: number; onMove: (from: number, to: number) => void; children: ReactNode;
}) {
  const row = useRef<HTMLLIElement>(null);
  const want = useRef<'up' | 'down' | null>(null);
  useLayoutEffect(() => {
    if (!want.current) return;
    const other = want.current === 'up' ? 'down' : 'up';
    (row.current?.querySelector<HTMLElement>(`[data-dir="${want.current}"]:not(:disabled)`) ?? row.current?.querySelector<HTMLElement>(`[data-dir="${other}"]`))?.focus();
    want.current = null;
  }, [index]);
  const go = (to: number, dir: 'up' | 'down') => { want.current = dir; onMove(index, to); };
  return (
    <li className="ro" ref={row}>
      <div className="ro__main">{children}</div>
      <span className="ro__btns">
        <button type="button" className="btn btn--ghost btn--sm" aria-label={`Move ${name} to top`} disabled={index === 0} onClick={() => go(0, 'down')}>To top</button>
        <button type="button" className="iconbtn iconbtn--sm" data-dir="up" aria-label={`Move ${name} up`} disabled={index === 0} onClick={() => go(index - 1, 'up')}><Icon name="up" /></button>
        <button type="button" className="iconbtn iconbtn--sm" data-dir="down" aria-label={`Move ${name} down`} disabled={index === count - 1} onClick={() => go(index + 1, 'down')}><Icon name="down" /></button>
      </span>
    </li>
  );
}
