import { useId, useState } from 'react';
import { Dialog, FieldShell, Icon } from '@brickbot/ui';
import type { StockType } from '../lib/data';
import { useCreateType, useDeleteType, useRenameType, useTypes } from '../lib/data/hooks';
import { useToast } from '../lib/toast';
import { AppLink } from '../components/AppLink';
import { PageHeader } from '../components/PageHeader';

const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function Types() {
  const types = useTypes();
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<StockType | null>(null);
  const [deleting, setDeleting] = useState<StockType | null>(null);
  const list = types.data ?? [];
  const add = () => setAdding(true);
  return (
    <>
      <PageHeader
        sub={types.data ? plural(list.length, 'type') : null}
        actions={<button type="button" className="btn btn--ghost" onClick={add}><Icon name="plus" />New type</button>}
      />
      <section className="pg" aria-label="Types">
        {types.isPending && <div aria-busy="true" aria-label="Loading types">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton trow-skel" style={{ opacity: 1 - i * 0.18 }} />)}</div>}
        {types.isError && (
          <div className="notice" role="alert">
            <span>{errText(types.error)}</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => void types.refetch()}>Try again</button>
          </div>
        )}
        {types.data && list.length === 0 && (
          <div className="pg__empty">
            <p className="pg__empty-t">No types yet</p>
            <p>Types group parts (Motor, Servo, Misc…). Add the first one, or import a CSV with a TAG column and they appear by themselves.</p>
            <button type="button" className="btn btn--ghost" onClick={add}><Icon name="plus" />New type</button>
          </div>
        )}
        {list.length > 0 && (
          <ul className="trows" aria-label="Types">
            {list.map((t) => (
              <li key={t.id} className="trow">
                <span className="trow__name">{t.name}</span>
                {t.parts > 0
                  ? <AppLink href={`/?type=${encodeURIComponent(t.name)}`} className="trow__n link tnum" aria-label={`${plural(t.parts, 'part')} of type ${t.name}, show them`}>{plural(t.parts, 'part')}</AppLink>
                  : <span className="trow__n tnum">No parts</span>}
                <button type="button" className="btn btn--ghost btn--sm" aria-label={`Rename type ${t.name}`} onClick={() => setRenaming(t)}>Rename</button>
                <button type="button" className="iconbtn iconbtn--sm" aria-label={`Delete type ${t.name}`} onClick={() => setDeleting(t)}><Icon name="trash" /></button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {adding && <TypeNameDialog onClose={() => setAdding(false)} />}
      {renaming && <TypeNameDialog type={renaming} onClose={() => setRenaming(null)} />}
      {deleting && <DeleteTypeDialog t={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}

/** New type, or Rename when `type` is given. */
function TypeNameDialog({ type, onClose }: { type?: StockType; onClose: () => void }) {
  const uid = useId();
  const toast = useToast();
  const create = useCreateType();
  const rename = useRenameType();
  const [name, setName] = useState(type?.name ?? '');
  const [error, setError] = useState('');
  const busy = create.isPending || rename.isPending;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const n = name.trim();
    if (!n) { setError('Give the type a name.'); return; }
    if (n === type?.name) { onClose(); return; }
    setError('');
    try {
      if (type) await rename.mutateAsync({ typeId: type.id, name: n });
      else await create.mutateAsync(n);
      toast({ message: type ? `Renamed ${type.name} to ${n}` : `Created type ${n}` });
      onClose();
    } catch (err) { setError(errText(err)); }
  }

  return (
    <Dialog title={type ? `Rename ${type.name}` : 'New type'} onClose={onClose} initialFocus="input"
      actions={<>
        <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
        <button type="submit" form={`${uid}-form`} className="btn btn--primary" disabled={busy}>{type ? (busy ? 'Renaming…' : 'Rename') : busy ? 'Creating…' : 'Create type'}</button>
      </>}>
      <form id={`${uid}-form`} className="pform" onSubmit={submit} noValidate>
        <FieldShell id={`${uid}-name`} label="Name" error={error || undefined}>
          <input id={`${uid}-name`} className="input" value={name} maxLength={60} autoComplete="off" placeholder="Sensor" aria-invalid={error ? true : undefined} aria-describedby={error ? `${uid}-name-err` : undefined} onChange={(e) => { setName(e.target.value); setError(''); }} />
        </FieldShell>
      </form>
    </Dialog>
  );
}

function DeleteTypeDialog({ t, onClose }: { t: StockType; onClose: () => void }) {
  const toast = useToast();
  const del = useDeleteType();
  const [error, setError] = useState('');
  return (
    <Dialog title={`Delete ${t.name}?`} role="alertdialog" onClose={onClose}
      actions={<>
        <button type="button" className="btn btn--ghost" onClick={onClose}>Keep it</button>
        <button type="button" className="btn btn--danger" disabled={del.isPending} onClick={() => {
          setError('');
          del.mutate(t.id, {
            onSuccess: (r) => {
              toast({ message: `Deleted type ${t.name}${r.merged > 0 ? ` · merged ${plural(r.merged, 'part')} into parts with the same name` : ''}` });
              onClose();
            },
            onError: (e) => setError(errText(e)),
          });
        }}>{del.isPending ? 'Deleting…' : 'Delete type'}</button>
      </>}>
      <p>Parts of this type are left with no type. Parts that then share a name are merged.</p>
      {t.parts > 0 && <p className="dlg__note">{plural(t.parts, 'part')} {t.parts === 1 ? 'is' : 'are'} of this type. No pieces are removed.</p>}
      {error && <p className="field__error" role="alert">{error}</p>}
    </Dialog>
  );
}
