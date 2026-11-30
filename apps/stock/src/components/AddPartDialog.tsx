import { useId, useMemo, useState } from 'react';
import { Dialog, FieldShell } from '@brickbot/ui';
import { STATUSES, STATUS_LABEL } from '../lib/data';
import type { Status } from '../lib/data';
import { useAddPart, useCreateType, useParts, useTypes } from '../lib/data/hooks';
import { usePartNav } from '../lib/nav';
import { useToast } from '../lib/toast';
import { CountInput, Stepper } from './bits';
import { NEW_TYPE, TypeField, resolveType } from './TypeField';

/** Add part: name (with the names you already have), type, how many, status, place. A part that matches one you have is merged into it. */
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
  const [location, setLocation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const names = useMemo(() => [...new Set(parts.map((p) => p.name))].sort((a, b) => a.localeCompare(b)), [parts]);
  const places = useMemo(() => [...new Set(parts.flatMap((p) => p.buckets.map((b) => b.location)).filter((l): l is string => !!l))].sort(), [parts]);
  const typeName = type === NEW_TYPE ? newType.trim() : type;
  const twin = name.trim() && parts.find((p) => p.name.toLowerCase() === name.trim().toLowerCase() && (p.typeName ?? '').toLowerCase() === typeName.toLowerCase());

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
        <FieldShell id={`${uid}-loc`} label="Place" optional>
          <input id={`${uid}-loc`} className="input" list={`${uid}-places`} value={location} maxLength={60} autoComplete="off" placeholder="Bin A3, Robot 1, Shelf B" onChange={(e) => setLocation(e.target.value)} />
          <datalist id={`${uid}-places`}>{places.map((n) => <option key={n} value={n} />)}</datalist>
        </FieldShell>
        {error && (name.trim() && !(type === NEW_TYPE && !newType.trim())) && <p className="field__error" role="alert">{error}</p>}
      </form>
    </Dialog>
  );
}
