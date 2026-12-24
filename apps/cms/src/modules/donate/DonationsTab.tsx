import { useMemo, useState } from 'react';
import { ConfirmDialog, DataTable, TablePage } from '../../components/edit';
import type { Column } from '../../components/edit';
import { formatDateTime } from '../../lib/dates';
import { useDonations, useHideName, useItems } from './data/hooks';
import type { Donation } from './data/types';
import { eur } from './money';

export function DonationsTab() {
  const q = useDonations();
  const items = useItems().data ?? [];
  const hide = useHideName();
  const [target, setTarget] = useState<Donation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rows = q.data ?? [];
  const total = useMemo(() => rows.reduce((s, d) => s + d.amountCents, 0), [rows]);
  const itemName = (id: string | null) => (id ? items.find((i) => i.id === id)?.name.en ?? 'Deleted item' : 'Whole season');

  const columns: Column<Donation>[] = [
    { id: 'date', header: 'Date', width: '11rem', cell: (d) => formatDateTime(d.createdAt), sort: (a, b) => a.createdAt.localeCompare(b.createdAt) },
    { id: 'amount', header: 'Amount', width: '7rem', align: 'end', cell: (d) => <span className="tnum">{eur(d.amountCents)}</span>, sort: (a, b) => a.amountCents - b.amountCents },
    { id: 'item', header: 'Item', cell: (d) => itemName(d.itemId), sort: (a, b) => itemName(a.itemId).localeCompare(itemName(b.itemId)) },
    { id: 'name', header: 'Public name', cell: (d) => d.donorName ?? <span className="don-none">Anonymous</span>, sort: (a, b) => (a.donorName ?? '').localeCompare(b.donorName ?? '') },
    { id: 'locale', header: 'Language', width: '7rem', secondary: true, cell: (d) => ({ en: 'English', ro: 'Romanian' }[d.locale ?? ''] ?? '') },
  ];

  return (
    <>
      <TablePage title="Donations" count={q.isSuccess ? `${rows.length} ${rows.length === 1 ? 'donation' : 'donations'} · ${eur(total)} in total` : undefined}>
        <DataTable<Donation>
          stack label="Donations" rows={rows} columns={columns} rowKey={(d) => d.id}
          loading={q.isPending} error={q.isError} onRetry={() => void q.refetch()} defaultSort={{ id: 'date', dir: 'desc' }}
          empty={{ title: 'No donations yet.', body: 'Payments made on the donation site show up here.' }}
          actions={(d) => d.donorName ? <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setError(null); setTarget(d); }}>Hide name</button> : null}
        />
      </TablePage>
      {target && (
        <ConfirmDialog title="Hide this name?" keep="Keep name" confirm="Hide name" busyLabel="Hiding" busy={hide.isPending} error={error} errorLead="Couldn’t hide it." onCancel={() => setTarget(null)}
          onConfirm={() => { hide.mutate(target.id, { onSuccess: () => setTarget(null), onError: (e) => setError(e instanceof Error ? e.message : 'Try again.') }); }}>
          <p>“{target.donorName}” will no longer show on the donation site. The {eur(target.amountCents)} still counts. It can’t be undone.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
