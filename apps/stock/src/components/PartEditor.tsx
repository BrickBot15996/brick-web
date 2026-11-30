import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@brickbot/ui';
import { STATUSES, STATUS_LABEL } from '../lib/data';
import type { BucketChange, Part, Status } from '../lib/data';
import { useEvents, useSetBuckets } from '../lib/data/hooks';
import { useRemoteChangedAt } from '../lib/data/remote';
import { editedWhen, who } from '../lib/format';
import { Glyph } from '../lib/icons';
import { useToast } from '../lib/toast';
import { useShell } from '../lib/shell';
import { CountInput, StatusLamp, Stepper } from './bits';
import { DeletePartDialog, EditPartDialog, MoveDialog } from './PartDialogs';

interface Row { status: Status; base: number; value: number }

/**
 * The part's four fixed buckets (Available, In use, Broken, In shipment), edited in place (the sheet on phones, the panel on
 * desktop). Counts are staged locally and sent by Save as one `stock_set_buckets` with the quantity the member saw as
 * `expected`, so a teammate's change in between is caught (PT409) instead of overwritten. After saving, an Undo toast sends
 * the inverse.
 */
export function PartEditor({ part, variant, onDirty }: { part: Part; variant: 'sheet' | 'panel'; onDirty?: (dirty: boolean) => void }) {
  const toast = useToast();
  const { session } = useShell();
  const save = useSetBuckets();
  const last = useEvents({ partId: part.id, limit: 1 }).data?.[0];
  const remoteAt = useRemoteChangedAt(part.id);

  // Staged edits: `edits` maps a status to the count the member typed.
  const [edits, setEdits] = useState<Partial<Record<Status, number>>>({});
  const [dialog, setDialog] = useState<null | 'move' | 'edit' | 'delete'>(null);
  const [error, setError] = useState('');
  const dirtySince = useRef(0);

  // The counts the member started from: kept fixed while editing, so `expected` is what they saw.
  const server = useMemo(() => Object.fromEntries(part.buckets.map((b) => [b.status, b.quantity])) as Record<Status, number>, [part.buckets]);
  const baseRef = useRef(server);
  if (Object.keys(edits).length === 0) baseRef.current = server;
  const base = baseRef.current;

  const rows: Row[] = useMemo(
    () => STATUSES.map((status) => ({ status, base: base[status] ?? 0, value: edits[status] ?? base[status] ?? 0 })),
    [base, edits],
  );

  const changed = rows.filter((r) => r.value !== r.base);
  const dirty = changed.length > 0;
  const total = rows.reduce((s, r) => s + r.value, 0);
  useEffect(() => { onDirty?.(dirty); }, [dirty, onDirty]);
  if (dirty && !dirtySince.current) dirtySince.current = Date.now();
  if (!dirty) dirtySince.current = 0;
  const stale = dirty && remoteAt > dirtySince.current;

  /** Moves a bucket's count by `delta` from whatever it is now (so quick taps add up), or to an absolute `to`. */
  const set = (r: Row, change: { delta: number } | { to: number }) => {
    setError('');
    setEdits((e) => {
      const cur = e[r.status] ?? r.base;
      const v = Math.max(0, 'to' in change ? change.to : cur + change.delta);
      const next = { ...e };
      if (v === r.base) delete next[r.status]; else next[r.status] = v;
      return next;
    });
  };
  const clear = () => { setEdits({}); setError(''); };

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!dirty || save.isPending) return;
    const changes: BucketChange[] = changed.map((r) => ({ status: r.status, quantity: r.value, expected: r.base }));
    const inverse: BucketChange[] = changed.map((r) => ({ status: r.status, quantity: r.base, expected: r.value }));
    save.mutate({ partId: part.id, changes }, {
      onSuccess: () => {
        clear();
        toast({
          message: `Saved ${changes.length} ${changes.length === 1 ? 'change' : 'changes'}`,
          action: { label: 'Undo', run: () => save.mutate({ partId: part.id, changes: inverse }, { onSuccess: () => toast({ message: 'Undone' }), onError: (er) => toast({ message: er.message }) }) },
        });
      },
      onError: (er) => {
        setError(er.message);
        // A stale write is refetched by the mutation; start over from the newest counts.
        if ((er as { stale?: boolean }).stale) setEdits({});
      },
    });
  }

  const sub = [`${total} total`, part.typeName?.toUpperCase(), part.location ? `Shelf ${part.location}` : null].filter(Boolean).join(' · ');
  const Title = variant === 'panel' ? 'h1' : 'h2';

  return (
    <>
    <form className={`pe pe--${variant}`} onSubmit={submit} noValidate>
      <header className="pe__head">
        <Title className="pe__title">{part.name}</Title>
        <p className="pe__sub">{sub}</p>
        {last && <p className="pe__last">Last changed by <b>{who(last.actorEmail, session.email)}</b> · {editedWhen(last.at)}</p>}
      </header>

      <ul className="pe__rows" aria-label="Buckets">
        {rows.map((r) => {
          const label = STATUS_LABEL[r.status];
          return (
            <li key={r.status} className="brow" data-changed={r.value !== r.base ? '' : undefined}>
              <StatusLamp status={r.status} />
              <span className="brow__lab">{label}{r.value !== r.base && <em>was {r.base}</em>}</span>
              <CountInput value={r.value} onChange={(n) => set(r, { to: n })} label={`${label} count`} />
              <Stepper label={label} onMinus={() => set(r, { delta: -1 })} onPlus={() => set(r, { delta: 1 })} minusDisabled={r.value <= 0} />
            </li>
          );
        })}
      </ul>

      <div className="pe__acts">
        <div className="pe__grid">
          <button type="button" className="btn btn--ghost btn--sm" disabled={dirty || part.total === 0} onClick={() => setDialog('move')}><Glyph name="move" />Move…</button>
          <button type="button" className="btn btn--ghost btn--sm" disabled={dirty} onClick={() => setDialog('edit')}><Icon name="blog" />Edit part</button>
        </div>
        <button type="button" className="pe__del" onClick={() => setDialog('delete')}><Icon name="trash" />Delete part</button>
      </div>
      {dirty && <p className="pe__hint">Save or discard your changes to move or edit this part.</p>}

      <div className="sbar" data-state={save.isPending ? 'busy' : dirty ? 'dirty' : 'clean'}>
        <div className="sbar__info">
          <span className="sbar__status">
            <span className={`led${dirty ? ' led--dirty' : ' led--idle'}`} aria-hidden="true" />
            {save.isPending ? 'Saving…' : dirty ? `${changed.length} unsaved` : 'No changes'}
          </span>
          {stale && !error && <span className="sbar__gap"><Icon name="alert" />Someone else just changed this part.</span>}
          {error && <span className="sbar__err" role="alert"><Icon name="alert" />{error}</span>}
        </div>
        <div className="sbar__btns">
          {dirty && <button type="button" className="btn btn--ghost btn--sm" onClick={clear}>Discard</button>}
          <button type="submit" className="btn btn--primary btn--sm" disabled={!dirty || save.isPending}>Save</button>
        </div>
      </div>

    </form>
    {/* The dialogs hold forms of their own, so they sit beside this form, not inside it. */}
    {dialog === 'move' && <MoveDialog part={part} onClose={() => setDialog(null)} />}
    {dialog === 'edit' && <EditPartDialog part={part} onClose={() => setDialog(null)} />}
    {dialog === 'delete' && <DeletePartDialog part={part} onClose={() => setDialog(null)} />}
    </>
  );
}
