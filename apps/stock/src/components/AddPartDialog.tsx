import { useId, useMemo, useState } from 'react';
import { Dialog, FieldShell } from '@brickbot/ui';
import { STATUSES, STATUS_LABEL } from '../lib/data';
import type { Status } from '../lib/data';
import { useAddPart, useCreateType, useParts, useShelves, useTypes } from '../lib/data/hooks';
import { usePartNav } from '../lib/nav';
import { useToast } from '../lib/toast';
import { CountInput, Stepper } from './bits';
import { NEW_TYPE, TypeField, resolveType } from './TypeField';

/** Add part: name (with the names you already have), type, shelf, how many, status. A part that matches one you have is merged into it. */
export function AddPartDialog({ onClose }: { onClose: () => void }) {
  const uid = useId();
  const toast = useToast();
  const openPart = usePartNav();
  const parts = useParts().data ?? [];
  const types = useTypes().data ?? [];
  const add = useAddPart();
  const createType = useCreateType();
  const [name, setName] = useState('');
  const [type, setType] = useState('');
  const [newType, setNewType] = useState('');
  const [qty, setQty] = useState(1);
  const [status, setStatus] = useState<Status>('available');
  const [shelfEdit, setShelfEdit] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const names = useMemo(() => [...new Set(parts.map((p) => p.name))].sort((a, b) => a.localeCompare(b)), [parts]);
  const shelves = useShelves();
  const typeName = type === NEW_TYPE ? newType.trim() : type;
  const sameName = name.trim() ? parts.filter((p) => p.name.toLowerCase() === name.trim().toLowerCase()) : [];
  const twin = sameName.find((p) => (p.typeName ?? '').toLowerCase() === typeName.toLowerCase());
  // A part has one shelf: when the name matches one you have, its shelf is filled in until you type another.
  const suggested = (twin ?? sameName.find((p) => p.location))?.location ?? '';
  const location = shelfEdit ?? suggested;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!name.trim()) { setError('Give the part a name.'); return; }
    setError(''); setBusy(true);
    try {
      const t = await resolveType(type, newType, types, (n) => createType.mutateAsync(n));
      const r = await add.mutateAsync({ name: name.trim(), type: t, quantity: qty, status, location: location.trim() || null });
      toast({ message: r.merged ? `Added to existing ${name.trim()}` : `Added ${name.trim()}` });
      onClose();
      openPart(r.partId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
      setBusy(false);
    }
  }

  return (
    <Dialog title="Add part" onClose={onClose} initialFocus="input"
      actions={<>
        <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
        <button type="submit" form={`${uid}-form`} className="btn btn--primary" disabled={busy}>{busy ? 'Adding…' : 'Add part'}</button>
      </>}>
      <form id={`${uid}-form`} className="pform" data-sheet onSubmit={submit} noValidate>
        <FieldShell id={`${uid}-name`} label="Name" error={error && !name.trim() ? error : undefined}
          hint={twin ? 'You already have this part. The pieces will be added to it.' : undefined}>
          <input id={`${uid}-name`} className="input" list={`${uid}-names`} value={name} maxLength={120} autoComplete="off" autoCapitalize="sentences" placeholder="goBILDA 5203 motor"
            onChange={(e) => setName(e.target.value)} aria-invalid={error && !name.trim() ? true : undefined} />
          <datalist id={`${uid}-names`}>{names.map((n) => <option key={n} value={n} />)}</datalist>
        </FieldShell>
        <TypeField id={`${uid}-type`} value={type} onChange={setType} newName={newType} onNewName={setNewType} error={error && type === NEW_TYPE && !newType.trim() ? error : undefined} />
        <FieldShell id={`${uid}-loc`} label="Shelf" optional
          hint={twin?.location && location.trim() !== twin.location ? `This part is on shelf ${twin.location} and keeps it. Change it with Edit part.` : undefined}>
          <input id={`${uid}-loc`} className="input" list={`${uid}-shelves`} value={location} maxLength={60} autoComplete="off" placeholder="B1" onChange={(e) => setShelfEdit(e.target.value)} />
          <datalist id={`${uid}-shelves`}>{shelves.map((n) => <option key={n} value={n} />)}</datalist>
        </FieldShell>
        <div className="field">
          <span className="field__label" id={`${uid}-qty`}>How many</span>
          <div className="pform__qty" role="group" aria-labelledby={`${uid}-qty`}>
            <CountInput value={qty} onChange={setQty} label="Quantity" />
            <Stepper label="quantity" onMinus={() => setQty((q) => Math.max(0, q - 1))} onPlus={() => setQty((q) => q + 1)} minusDisabled={qty <= 0} />
          </div>
        </div>
        <FieldShell id={`${uid}-status`} label="Status">
          <select id={`${uid}-status`} className="input input--select" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </FieldShell>
        {error && (name.trim() && !(type === NEW_TYPE && !newType.trim())) && <p className="field__error" role="alert">{error}</p>}
      </form>
    </Dialog>
  );
}
