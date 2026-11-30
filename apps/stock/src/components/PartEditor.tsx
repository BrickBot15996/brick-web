import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Icon, FieldShell } from '@brickbot/ui';
import { STATUSES, STATUS_LABEL, bucketKey } from '../lib/data';
import type { Bucket, BucketChange, Part, Status } from '../lib/data';
import { useEvents, useParts, useSetBuckets } from '../lib/data/hooks';
import { useRemoteChangedAt } from '../lib/data/remote';
import { editedWhen, who } from '../lib/format';
import { Glyph } from '../lib/icons';
import { useToast } from '../lib/toast';
import { useShell } from '../lib/shell';
import { CountInput, StatusLamp, Stepper } from './bits';
import { DeletePartDialog, EditPartDialog, MoveDialog } from './PartDialogs';

interface Row { key: string; status: Status; location: string | null; base: number; value: number }

/**
 * The part's buckets, edited in place (the sheet on phones, the panel on desktop). Counts are staged locally and sent by
 * Save as one `stock_set_buckets` with the quantity the member saw as `expected`, so a teammate's change in between is
 * caught (PT409) instead of overwritten. After saving, an Undo toast sends the inverse.
 */
export function PartEditor({ part, variant, onDirty }: { part: Part; variant: 'sheet' | 'panel'; onDirty?: (dirty: boolean) => void }) {
  const uid = useId();
  const toast = useToast();
  const { session } = useShell();
  const save = useSetBuckets();
  const allParts = useParts().data ?? [];
  const last = useEvents({ partId: part.id, limit: 1 }).data?.[0];
  const remoteAt = useRemoteChangedAt(part.id);

  // Staged edits: `edits` maps a bucket key to the count the member typed; `added` are buckets that do not exist yet.
  const [edits, setEdits] = useState<Record<string, number>>({});
  const [added, setAdded] = useState<{ status: Status; location: string | null }[]>([]);
  const [dialog, setDialog] = useState<null | 'move' | 'edit' | 'delete'>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const dirtySince = useRef(0);

  // The counts the member started from: kept fixed while editing, so `expected` is what they saw.
  const server = useMemo(() => Object.fromEntries(part.buckets.map((b) => [bucketKey(b), b.quantity])), [part.buckets]);
  const baseRef = useRef(server);
  if (Object.keys(edits).length === 0 && added.length === 0) baseRef.current = server;
  const base = baseRef.current;

  const rows: Row[] = useMemo(() => {
    const seen = new Set<string>();
    const out: Row[] = [];
    const push = (status: Status, location: string | null) => {
      const key = bucketKey({ status, location });
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ key, status, location, base: base[key] ?? 0, value: edits[key] ?? base[key] ?? 0 });
    };
    // The rows of the counts we started from, plus any a teammate has since added (they show, unedited).
    const all: Bucket[] = [...Object.keys(base).map((k) => { const [s, l] = k.split('|'); return { status: s as Status, location: l || null, quantity: base[k] }; }), ...part.buckets];
    for (const b of all) push(b.status, b.location);
    for (const a of added) push(a.status, a.location);
    return out.sort((a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) || (a.location ?? '').localeCompare(b.location ?? ''));
  }, [base, part.buckets, edits, added]);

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
      const cur = e[r.key] ?? r.base;
      const v = Math.max(0, 'to' in change ? change.to : cur + change.delta);
      const next = { ...e };
      if (v === r.base) delete next[r.key]; else next[r.key] = v;
      return next;
    });
  };
  const clear = () => { setEdits({}); setAdded([]); setError(''); setAdding(false); };

  const places = useMemo(() => [...new Set(allParts.flatMap((p) => p.buckets.map((b) => b.location)).filter((l): l is string => !!l))].sort(), [allParts]);

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!dirty || save.isPending) return;
    const changes: BucketChange[] = changed.map((r) => ({ status: r.status, location: r.location, quantity: r.value, expected: r.base }));
    const inverse: BucketChange[] = changed.map((r) => ({ status: r.status, location: r.location, quantity: r.base, expected: r.value }));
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
        if ((er as { stale?: boolean }).stale) { setEdits({}); setAdded([]); }
      },
    });
  }

  const sub = [`${total} total`, part.typeName?.toUpperCase()].filter(Boolean).join(' · ');
  const Title = variant === 'panel' ? 'h1' : 'h2';

  return (
    <>
    <form className={`pe pe--${variant}`} onSubmit={submit} noValidate>
      <header className="pe__head">
        <Title className="pe__title">{part.name}</Title>
        <p className="pe__sub">{sub}</p>
        {last && <p className="pe__last">Last changed by <b>{who(last.actorEmail, session.email)}</b> · {editedWhen(last.at)}</p>}
      </header>

      {rows.length === 0 ? (
        <p className="pe__none">No pieces yet. Add a bucket to start counting.</p>
      ) : (
        <ul className="pe__rows" aria-label="Buckets">
          {rows.map((r) => {
            const label = `${STATUS_LABEL[r.status]}${r.location ? `, ${r.location}` : ''}`;
            return (
              <li key={r.key} className="brow" data-changed={r.value !== r.base ? '' : undefined}>
                <StatusLamp status={r.status} />
                <span className="brow__lab">{STATUS_LABEL[r.status]}
                  {(r.location || r.value !== r.base) && <em>{[r.location, r.value !== r.base ? `was ${r.base}` : null].filter(Boolean).join(' · ')}</em>}
                </span>
                <CountInput value={r.value} onChange={(n) => set(r, { to: n })} label={`${label} count`} />
                <Stepper label={label} onMinus={() => set(r, { delta: -1 })} onPlus={() => set(r, { delta: 1 })} minusDisabled={r.value <= 0} />
              </li>
            );
          })}
        </ul>
      )}

      <div className="pe__acts">
        {adding
          ? <AddBucket uid={uid} places={places} onCancel={() => setAdding(false)} onAdd={(status, location, n) => {
            const key = bucketKey({ status, location });
            setAdded((a) => (a.some((x) => bucketKey(x) === key) ? a : [...a, { status, location }]));
            setEdits((e) => ({ ...e, [key]: (e[key] ?? base[key] ?? 0) + n }));
            setAdding(false);
          }} />
          : (
            <div className="pe__grid">
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAdding(true)}><Icon name="plus" />Add a bucket</button>
              <button type="button" className="btn btn--ghost btn--sm" disabled={dirty || part.total === 0} onClick={() => setDialog('move')}><Glyph name="move" />Move…</button>
              <button type="button" className="btn btn--ghost btn--sm" disabled={dirty} onClick={() => setDialog('edit')}><Icon name="blog" />Edit part</button>
            </div>
          )}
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

function AddBucket({ uid, places, onAdd, onCancel }: { uid: string; places: string[]; onAdd: (s: Status, loc: string | null, n: number) => void; onCancel: () => void }) {
  const [status, setStatus] = useState<Status>('available');
  const [loc, setLoc] = useState('');
  const [n, setN] = useState(1);
  return (
    <fieldset className="pe__add" onKeyDown={(e) => {
      // Enter here adds the bucket; it must not save the part behind it.
      if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); if (n >= 1) onAdd(status, loc.trim() || null, n); }
    }}>
      <legend className="label">New bucket</legend>
      <FieldShell id={`${uid}-bs`} label="Status">
        <select id={`${uid}-bs`} className="input input--select" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
      </FieldShell>
      <FieldShell id={`${uid}-bl`} label="Place" optional>
        <input id={`${uid}-bl`} className="input" list={`${uid}-bp`} value={loc} maxLength={60} autoComplete="off" placeholder="Robot 1" onChange={(e) => setLoc(e.target.value)} />
        <datalist id={`${uid}-bp`}>{places.map((p) => <option key={p} value={p} />)}</datalist>
      </FieldShell>
      <div className="field">
        <span className="field__label" id={`${uid}-bn`}>How many</span>
        <div className="pform__qty" role="group" aria-labelledby={`${uid}-bn`}>
          <CountInput value={n} onChange={setN} label="Count" />
          <Stepper label="count" onMinus={() => setN((x) => Math.max(1, x - 1))} onPlus={() => setN((x) => x + 1)} minusDisabled={n <= 1} />
        </div>
      </div>
      <div className="pe__addbtns">
        <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn--ghost btn--sm" disabled={n < 1} onClick={() => onAdd(status, loc.trim() || null, Math.max(1, n))}>Add bucket</button>
      </div>
    </fieldset>
  );
}
