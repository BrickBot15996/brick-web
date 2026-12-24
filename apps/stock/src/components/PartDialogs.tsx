import { useId, useState } from 'react';
import { Dialog, FieldShell } from '@brickbot/ui';
import { STATUSES, STATUS_LABEL } from '../lib/data';
import type { Part, Status } from '../lib/data';
import { useCreateType, useDeletePart, useMovePart, useShelves, useTypes, useUpdatePart } from '../lib/data/hooks';
import { usePartNav } from '../lib/nav';
import { useToast } from '../lib/toast';
import { CountInput, Stepper } from './bits';
import { TypeField, resolveType } from './TypeField';

const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');

/** Other move: some pieces from one status to another status, and/or to the same part under another type. Moving back is one tap on Undo. */
export function MoveDialog({ part, onClose }: { part: Part; onClose: () => void }) {
  const uid = useId();
  const toast = useToast();
  const openPart = usePartNav();
  const move = useMovePart();
  const createType = useCreateType();
  const types = useTypes().data ?? [];
  const buckets = part.buckets.filter((b) => b.quantity > 0);
  const [from, setFrom] = useState(0);
  const src = buckets[from];
  const [qty, setQty] = useState(1);
  const [toStatus, setToStatus] = useState<Status>(() => (buckets[0]?.status === 'in_use' ? 'available' : 'in_use'));
  const [type, setType] = useState('');
  const [newType, setNewType] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const q = Math.min(Math.max(1, qty), src?.quantity ?? 1);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !src) return;
    if (toStatus === src.status && type === '') { setError('Pick another status or a new type to move to.'); return; }
    setError(''); setBusy(true);
    try {
      const toType = type === '' ? null : await resolveType(type, newType, types, (n) => createType.mutateAsync(n));
      const r = await move.mutateAsync({ partId: part.id, fromStatus: src.status, quantity: q, toStatus, toType });
      // mutateAsync: callbacks given to mutate() never run once this dialog has closed.
      const back = () => void move.mutateAsync({ partId: r.toPartId, fromStatus: toStatus, quantity: q, toStatus: src.status, toType: toType ? (part.typeName ?? '') : null })
        .then(() => toast({ message: 'Moved back' }), (er) => toast({ message: errText(er) }));
      toast({ message: `Moved ${q} to ${STATUS_LABEL[toStatus]}`, action: { label: 'Undo', run: back } });
      onClose();
      if (r.toPartId !== part.id) openPart(r.toPartId);
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  }

  if (!src) {
    return <Dialog title="Other move" onClose={onClose} actions={<button type="button" className="btn btn--ghost" onClick={onClose}>Close</button>}><p>There are no pieces to move yet.</p></Dialog>;
  }
  return (
    <Dialog title="Other move" onClose={onClose} initialFocus="select"
      actions={<>
        <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
        <button type="submit" form={`${uid}-form`} className="btn btn--primary" disabled={busy}>{busy ? 'Moving…' : 'Move'}</button>
      </>}>
      <form id={`${uid}-form`} className="pform" data-sheet onSubmit={submit} noValidate>
        <p className="dlg__note">{part.name}</p>
        <FieldShell id={`${uid}-from`} label="From">
          <select id={`${uid}-from`} className="input input--select" value={from} onChange={(e) => { setFrom(Number(e.target.value)); setQty(1); setError(''); }}>
            {buckets.map((b, i) => <option key={b.status} value={i}>{STATUS_LABEL[b.status]} ({b.quantity})</option>)}
          </select>
        </FieldShell>
        <div className="field">
          <span className="field__label" id={`${uid}-qty`}>How many <span className="field__opt">of {src.quantity}</span></span>
          <div className="pform__qty" role="group" aria-labelledby={`${uid}-qty`}>
            <CountInput value={q} onChange={setQty} label="Quantity to move" max={src.quantity} />
            <Stepper label="quantity to move" onMinus={() => setQty(q - 1)} onPlus={() => setQty(q + 1)} minusDisabled={q <= 1} plusDisabled={q >= src.quantity} />
          </div>
        </div>
        <FieldShell id={`${uid}-to`} label="To">
          <select id={`${uid}-to`} className="input input--select" value={toStatus} onChange={(e) => { setToStatus(e.target.value as Status); setError(''); }}>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </FieldShell>
        <TypeField id={`${uid}-type`} label="Change type" empty={`Keep ${part.typeName ?? 'no type'}`} value={type} onChange={setType} newName={newType} onNewName={setNewType} />
        {error && <p className="field__error" role="alert">{error}</p>}
      </form>
    </Dialog>
  );
}

/** Edit part: its name, type and shelf. If the name and type match another part, the two are merged and you land on the survivor. */
export function EditPartDialog({ part, onClose }: { part: Part; onClose: () => void }) {
  const uid = useId();
  const toast = useToast();
  const openPart = usePartNav();
  const update = useUpdatePart();
  const createType = useCreateType();
  const types = useTypes().data ?? [];
  const [name, setName] = useState(part.name);
  const [type, setType] = useState(part.typeName ?? '');
  const [newType, setNewType] = useState('');
  const [shelf, setShelf] = useState(part.location ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const shelves = useShelves();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!name.trim()) { setError('Give the part a name.'); return; }
    setError(''); setBusy(true);
    try {
      const t = await resolveType(type, newType, types, (n) => createType.mutateAsync(n));
      const r = await update.mutateAsync({ partId: part.id, name: name.trim(), type: t, location: shelf.trim() || null });
      if (r.merged) { toast({ message: `Merged into ${name.trim()}` }); openPart(r.partId); }
      else toast({ message: 'Saved' });
      onClose();
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog title="Edit part" onClose={onClose} initialFocus="input"
      actions={<>
        <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
        <button type="submit" form={`${uid}-form`} className="btn btn--primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </>}>
      <form id={`${uid}-form`} className="pform" data-sheet onSubmit={submit} noValidate>
        <FieldShell id={`${uid}-name`} label="Name" error={error && !name.trim() ? error : undefined}>
          <input id={`${uid}-name`} className="input" value={name} maxLength={120} autoComplete="off" onChange={(e) => setName(e.target.value)} aria-invalid={error && !name.trim() ? true : undefined} />
        </FieldShell>
        <TypeField id={`${uid}-type`} value={type} onChange={setType} newName={newType} onNewName={setNewType} />
        <FieldShell id={`${uid}-shelf`} label="Shelf" optional>
          <input id={`${uid}-shelf`} className="input" list={`${uid}-shelves`} value={shelf} maxLength={60} autoComplete="off" placeholder="B1" onChange={(e) => setShelf(e.target.value)} />
          <datalist id={`${uid}-shelves`}>{shelves.map((n) => <option key={n} value={n} />)}</datalist>
        </FieldShell>
        <p className="dlg__note">If another part already has this name and type, the two are merged and their pieces add up. The merged part keeps its own shelf, or takes this one if it has none.</p>
        {error && name.trim() && <p className="field__error" role="alert">{error}</p>}
      </form>
    </Dialog>
  );
}

/** Delete part: says how many pieces go with it. */
export function DeletePartDialog({ part, onClose }: { part: Part; onClose: () => void }) {
  const toast = useToast();
  const openPart = usePartNav();
  const del = useDeletePart();
  const [error, setError] = useState('');
  return (
    <Dialog title={`Delete ${part.name}?`} role="alertdialog" onClose={onClose}
      actions={<>
        <button type="button" className="btn btn--ghost" onClick={onClose}>Keep it</button>
        <button type="button" className="btn btn--danger" disabled={del.isPending} onClick={() => {
          setError('');
          del.mutate(part.id, {
            onSuccess: () => { toast({ message: `Deleted ${part.name}` }); onClose(); openPart(null, { replace: true, ignoreBlocker: true }); },
            onError: (e) => setError(errText(e)),
          });
        }}>{del.isPending ? 'Deleting…' : 'Delete part'}</button>
      </>}>
      <p>{part.total === 0 ? 'This part has no pieces.' : <>This removes <b>{part.total} {part.total === 1 ? 'piece' : 'pieces'}</b> from the count.</>} It can’t be undone, but the history keeps a line about it.</p>
      {error && <p className="field__error" role="alert">{error}</p>}
    </Dialog>
  );
}
