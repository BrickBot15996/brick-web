import { useMemo, useState } from 'react';
import { Outlet, useRouterState } from '@tanstack/react-router';
import { Icon } from '@brickbot/ui';
import { AppLink } from '../../components/AppLink';
import { EditorEmpty, ListPane, ListRow, MasterDetail, ReorderRow, Thumb, useReorder } from '../../components/edit';
import type { ListState } from '../../components/edit';
import { useCategories, useItems, useReorderItems } from './data/hooks';
import { goalCents } from './data/types';
import type { FundingItem } from './data/types';
import { eur } from './money';
import { useUrlState } from '../../lib/url-state';

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
export const ITEMS_BASE = '/donate/items';
const BASE = ITEMS_BASE;

/** A group header where the highlighted group starts, and where the other items start below it. */
const caption = (arr: FundingItem[], n: number) =>
  n === 0 && arr[0].highlight ? 'Highlighted' : !arr[n].highlight && arr[n - 1]?.highlight ? 'Other items' : null;

export function ItemsLayout() {
  const q = useItems();
  const cats = useCategories().data?.categories ?? [];
  const reorder = useReorderItems();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const selected = pathname.startsWith(`${BASE}/`) && !pathname.endsWith('/new') ? decodeURIComponent(pathname.slice(BASE.length + 1).replace(/\/$/, '')) : null;
  const [{ q: query, category, status }, setUrl] = useUrlState('/donate/items', { q: '', category: 'all', status: 'all' }, (k, v) => k !== 'status' || ['all', 'open', 'bought'].includes(v));
  const [ordering, setOrdering] = useState(false);
  const all = q.data ?? [];

  const shown = useMemo(() => {
    const n = norm(query.trim());
    return all.filter((i) => (category === 'all' || i.categoryId === category) && (status === 'all' || i.status === status) && (!n || norm(`${i.name.en} ${i.name.ro}`).includes(n)));
  }, [all, query, category, status]);
  const state: ListState = q.isPending ? 'loading' : q.isError ? 'error' : all.length === 0 ? 'empty' : shown.length === 0 ? 'noresults' : 'ready';
  const catName = (id: string) => cats.find((c) => c.id === id)?.name.en ?? '';

  // Order is global (the donation site funds from the top down), so reordering always shows every item. Highlighted items
  // are the first group; an item only moves within its group.
  const order = useReorder(all.map((x) => x.id), (ids) => reorder.mutateAsync(ids));
  const ordered = order.ids.flatMap((id) => all.filter((x) => x.id === id));
  const hot = ordered.filter((x) => x.highlight).length;

  const meta = (i: FundingItem) => [i.highlight ? i.highlight.en : null, catName(i.categoryId), eur(goalCents(i)), i.status === 'bought' ? 'Bought' : 'Open', i.published ? null : 'Draft'].filter(Boolean).join(' · ');

  return (
    <MasterDetail base={BASE} list={
      <ListPane
        title="Donation items"
        count={`${shown.length} ${shown.length === 1 ? 'item' : 'items'}`}
        search={{ value: query, onChange: (q) => setUrl({ q }), label: 'Search items', disabled: ordering }}
        action={<AppLink href={`${BASE}/new`} className="btn btn--primary btn--sm"><Icon name="plus" />New</AppLink>}
        filters={!ordering && (
          <>
            <label className="lp__filter"><span className="label">Category</span>
              <select className="input input--select input--sm" value={category} onChange={(e) => setUrl({ category: e.target.value })}>
                <option value="all">All categories</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name.en}</option>)}
              </select>
            </label>
            <label className="lp__filter"><span className="label">Status</span>
              <select className="input input--select input--sm" value={status} onChange={(e) => setUrl({ status: e.target.value })}>
                <option value="all">All</option>
                <option value="open">Open</option>
                <option value="bought">Bought</option>
              </select>
            </label>
          </>
        )}
        toolbar={all.length > 1 && (
          <button type="button" className="btn btn--ghost btn--sm lp__mode" aria-pressed={ordering} onClick={() => { setOrdering(!ordering); setUrl({ q: '', category: 'all', status: 'all' }); }}>
            {ordering ? 'Done' : <><Icon name="reorder" />Reorder</>}
          </button>
        )}
        state={state}
        empty={{ title: 'No items yet.', body: 'Add what the team needs this season and it joins the donation catalogue.' }}
        noResults="No item matches. Try another category or status, or clear the search."
        onRetry={() => void q.refetch()}
      >
        {(ordering ? ordered : shown).map((i, n, arr) => {
          const start = i.highlight ? 0 : hot;
          return [
            caption(arr, n) ? <li key={`${i.id}-cap`} className="don-cap" aria-hidden="true">{caption(arr, n)}</li> : null,
            ordering ? (
              <ReorderRow key={i.id} name={i.name.en} index={n - start} count={i.highlight ? hot : arr.length - hot} onMove={(a, b) => order.move(a + start, b + start)}>
                <Thumb src={i.image} />
                <span className="lrow__text"><span className="lrow__name">{i.name.en}</span></span>
              </ReorderRow>
            ) : (
              <ListRow key={i.id} href={`${BASE}/${i.id}`} selected={selected === i.id} thumb={<Thumb src={i.image} />} name={i.name.en} meta={meta(i)} />
            ),
          ];
        })}
        {ordering && <li className={order.error ? 'field__error' : 'sr-only'} role="status">{order.error ?? (order.saving ? 'Saving the order' : 'Order saved')}</li>}
      </ListPane>
    }>
      <Outlet />
    </MasterDetail>
  );
}

export function ItemsIndex() {
  return <EditorEmpty text="Pick an item to edit it, or add a new one." action={<AppLink href={`${BASE}/new`} className="btn btn--primary"><Icon name="plus" />New item</AppLink>} />;
}
