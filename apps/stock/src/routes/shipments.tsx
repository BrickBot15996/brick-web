import { useEffect, useRef, useState } from 'react';
import { Dialog, Icon } from '@brickbot/ui';
import { STATUSES, STATUS_LABEL } from '../lib/data';
import type { Shipment, Status } from '../lib/data';
import { useBatchDelete, useBatchSetStatus, useSession, useShipments } from '../lib/data/hooks';
import { who } from '../lib/format';
import { useToast } from '../lib/toast';
import { DownloadCsv } from '../components/DownloadCsv';
import { ExampleCsv } from '../components/ExampleCsv';
import { ImportDialog } from '../components/ImportDialog';
import { PageHeader } from '../components/PageHeader';
import { StatusLamp } from '../components/bits';

const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const name = (s: Shipment) => s.label?.trim() || 'Unnamed shipment';

export function Shipments() {
  const ships = useShipments();
  const me = useSession().data?.email ?? '';
  const [importing, setImporting] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Shipment | null>(null);
  const list = ships.data ?? [];

  const open = () => setImporting(true);
  return (
    <>
      <PageHeader
        sub={ships.data ? plural(list.length, 'shipment') : null}
        actions={<>
          <DownloadCsv />
          <button type="button" className="btn btn--ghost" onClick={open}><Icon name="plus" />Import CSV</button>
        </>}
      />
      <section className="pg" aria-label="Shipments">
        {ships.isPending && <div aria-busy="true" aria-label="Loading shipments">{[0, 1, 2].map((i) => <div key={i} className="skeleton ship-skel" style={{ opacity: 1 - i * 0.2 }} />)}</div>}
        {ships.isError && (
          <div className="notice" role="alert">
            <span>{errText(ships.error)}</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => void ships.refetch()}>Try again</button>
          </div>
        )}
        {ships.data && list.length === 0 && (
          <div className="pg__empty">
            <p className="pg__empty-t">No shipments yet</p>
            <p>Import a CSV from a supplier order and its parts arrive as one shipment, ready to set to Available when the box does.</p>
            <button type="button" className="btn btn--ghost" onClick={open}><Icon name="plus" />Import CSV</button>
            <ExampleCsv />
          </div>
        )}
        {list.length > 0 && (
          <ul className="ships" aria-label="Shipments, newest first">
            {list.map((s) => <ShipmentCard key={s.id} s={s} me={me} fresh={fresh === s.id} onSeen={() => setFresh(null)} onDelete={() => setDeleting(s)} />)}
          </ul>
        )}
      </section>
      {importing && <ImportDialog onClose={() => setImporting(false)} onDone={setFresh} />}
      {deleting && <DeleteShipmentDialog s={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}

function ShipmentCard({ s, me, fresh, onSeen, onDelete }: { s: Shipment; me: string; fresh: boolean; onSeen: () => void; onDelete: () => void }) {
  const toast = useToast();
  const set = useBatchSetStatus();
  const li = useRef<HTMLLIElement>(null);
  const [target, setTarget] = useState<Status | ''>('');
  const [asking, setAsking] = useState<Status | null>(null);
  const [error, setError] = useState('');
  const only = s.statuses.length === 1 ? s.statuses[0] : undefined;

  // A shipment that was just imported scrolls into view and glows once.
  useEffect(() => {
    if (!fresh) return;
    li.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const t = window.setTimeout(onSeen, 4000);
    return () => window.clearTimeout(t);
  }, [fresh, onSeen]);

  function apply(status: Status, undo?: Status) {
    setError('');
    set.mutate({ batchId: s.id, status }, {
      onSuccess: () => toast({
        message: `Marked ${name(s)} ${STATUS_LABEL[status]}`,
        // Only offered where it is exact: a shipment that was all In shipment goes back to it whole.
        action: undo ? { label: 'Undo', run: () => set.mutate({ batchId: s.id, status: undo }, { onError: (e) => toast({ message: errText(e) }) }) } : undefined,
      }),
      onError: (e) => setError(errText(e)),
    });
  }

  // With one status before, the change can be put back exactly; with several it can't, so it is asked first.
  const choose = (to: Status) => { setTarget(''); if (only) apply(to, only); else setAsking(to); };
  const list = s.statuses.map((x) => STATUS_LABEL[x]);

  return (
    <li ref={li} className="ship" data-fresh={fresh || undefined}>
      <div className="ship__head">
        <h2 className="ship__name">{name(s)}</h2>
        <p className="ship__when tnum">{day(s.createdAt)}</p>
      </div>
      <p className="ship__meta">
        <span>{who(s.createdByEmail, me)}</span>
        <span><b className="tnum">{s.itemCount}</b> {s.itemCount === 1 ? 'part' : 'parts'}</span>
        <span><b className="tnum">{s.totalPieces}</b> {s.totalPieces === 1 ? 'piece' : 'pieces'}</span>
      </p>
      <p className="ship__lamps" aria-label={`Status: ${s.statuses.length ? s.statuses.map((x) => STATUS_LABEL[x]).join(', ') : 'no pieces left'}`}>
        {s.statuses.length === 0 && <span className="ship__none">No pieces left in it</span>}
        {s.statuses.map((x) => <span key={x}><StatusLamp status={x} />{STATUS_LABEL[x]}</span>)}
      </p>
      <div className="ship__acts">
        {s.statuses.includes('in_shipment') && (
          <button type="button" className="btn btn--ghost btn--sm" disabled={set.isPending} onClick={() => choose('available')}>
            <Icon name="check" />Mark all as arrived
          </button>
        )}
        {s.statuses.length > 0 && (
          <div className="ship__set">
            <select className="input input--select input--sm" aria-label={`Change status of all of ${name(s)}`} value={target === only ? '' : target} onChange={(e) => setTarget(e.target.value as Status | '')}>
              <option value="">Change status to…</option>
              {STATUSES.filter((x) => x !== only).map((x) => <option key={x} value={x}>{STATUS_LABEL[x]}</option>)}
            </select>
            <button type="button" className="btn btn--ghost btn--sm" disabled={set.isPending || !target || target === only} onClick={() => target && choose(target)}>Change</button>
          </div>
        )}
        <button type="button" className="btn btn--ghost btn--sm ship__del" onClick={onDelete}><Icon name="trash" />Delete shipment</button>
      </div>
      {error && <p className="field__error" role="alert">{error}</p>}
      {asking && (
        <Dialog title={`Set all of ${name(s)} to ${STATUS_LABEL[asking]}?`} role="alertdialog" onClose={() => setAsking(null)}
          actions={<>
            <button type="button" className="btn btn--ghost" onClick={() => setAsking(null)}>Cancel</button>
            <button type="button" className="btn btn--primary" onClick={() => { setAsking(null); apply(asking); }}>Set all to {STATUS_LABEL[asking]}</button>
          </>}>
          <p><b>{plural(s.totalPieces, 'piece')}</b> {s.totalPieces === 1 ? 'is' : 'are'} {list.slice(0, -1).join(', ')} and {list[list.length - 1]}. All of them become {STATUS_LABEL[asking]}. This can’t be undone.</p>
        </Dialog>
      )}
    </li>
  );
}

function DeleteShipmentDialog({ s, onClose }: { s: Shipment; onClose: () => void }) {
  const toast = useToast();
  const del = useBatchDelete();
  const [error, setError] = useState('');
  return (
    <Dialog title={`Delete ${name(s)}?`} role="alertdialog" onClose={onClose}
      actions={<>
        <button type="button" className="btn btn--ghost" onClick={onClose}>Keep it</button>
        <button type="button" className="btn btn--danger" disabled={del.isPending} onClick={() => {
          setError('');
          del.mutate(s.id, {
            onSuccess: (r) => { toast({ message: `Deleted ${name(s)} and ${plural(r.pieces, 'piece')}` }); onClose(); },
            onError: (e) => setError(errText(e)),
          });
        }}>{del.isPending ? 'Deleting…' : 'Delete shipment'}</button>
      </>}>
      <p>
        {s.totalPieces === 0 ? 'This shipment has no pieces left.' : <>This removes <b>{plural(s.totalPieces, 'piece')}</b> from the count.</>}{' '}
        That includes pieces that were moved to another status or place after the import: they still belong to this shipment, so they go too.
      </p>
      <p>Parts this import created and that end up empty are deleted as well. It can’t be undone, but History keeps a line about it.</p>
      {error && <p className="field__error" role="alert">{error}</p>}
    </Dialog>
  );
}
