import { useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useRouterState } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Icon } from '@brickbot/ui';
import { AppLink } from '../../components/AppLink';
import { EditorEmpty, ListPane, ListRow, MasterDetail, Thumb } from '../../components/edit';
import type { ListState } from '../../components/edit';
import { donateKeys, useCategories, useItems, useReorderItems } from './data/hooks';
import { goalCents } from './data/types';
import type { FundingItem } from './data/types';
import { eur } from './money';

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
export const ITEMS_BASE = '/donate/items';
const BASE = ITEMS_BASE;

/** A group header where the highlighted group starts, and where the other items start below it. */
const caption = (arr: FundingItem[], n: number) =>
  n === 0 && arr[0].highlight ? 'Highlighted' : !arr[n].highlight && arr[n - 1]?.highlight ? 'Other items' : null;

export function ItemsLayout() {
  const q = useItems();
  const cats = useCategories().data?.categories ?? [];
  const qc = useQueryClient();
  const reorder = useReorderItems();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const selected = pathname.startsWith(`${BASE}/`) && !pathname.endsWith('/new') ? decodeURIComponent(pathname.slice(BASE.length + 1).replace(/\/$/, '')) : null;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [ordering, setOrdering] = useState(false);
  const [note, setNote] = useState('');
  const focusNext = useRef<string | null>(null);
  const all = q.data ?? [];

  const shown = useMemo(() => {
    const n = norm(query.trim());
    return all.filter((i) => (category === 'all' || i.categoryId === category) && (status === 'all' || i.status === status) && (!n || norm(`${i.name.en} ${i.name.ro}`).includes(n)));
  }, [all, query, category, status]);
  const state: ListState = q.isPending ? 'loading' : q.isError ? 'error' : all.length === 0 ? 'empty' : shown.length === 0 ? 'noresults' : 'ready';
  const catName = (id: string) => cats.find((c) => c.id === id)?.name.en ?? '';

  useEffect(() => {
    if (!focusNext.current) return;
    document.querySelector<HTMLElement>(`[data-act="${focusNext.current}"]:not(:disabled)`)?.focus();
    focusNext.current = null;
  });

  // Order is global (the funding waterfall runs top to bottom), so reordering always shows every item. Highlighted items
  // are the first group; an item only moves within its group.
  const hot = all.filter((x) => x.highlight).length;
  const move = (i: number, to: number) => {
    const ids = all.map((x) => x.id);
    const id = ids[i];
    [ids[i], ids[to]] = [ids[to], ids[i]];
    qc.setQueryData<FundingItem[]>(donateKeys.items, (cur) => (cur ? ids.map((x) => cur.find((p) => p.id === x)!) : cur));
    reorder.mutate(ids);
    setNote(`${all[i].name.en} moved to position ${to + 1} of ${all.length}.`);
    const dir = to < i ? 'up' : 'down';
    focusNext.current = `${id}:${(dir === 'up' && to === 0) || (dir === 'down' && to === all.length - 1) ? (dir === 'up' ? 'down' : 'up') : dir}`;
  };

  const meta = (i: FundingItem) => [i.highlight ? i.highlight.en : null, catName(i.categoryId), eur(goalCents(i)), i.status === 'bought' ? 'Bought' : 'Open', i.published ? null : 'Draft'].filter(Boolean).join(' · ');

  return (
    <MasterDetail base={BASE} list={
      <ListPane
        title="Donation items"
        count={`${shown.length} ${shown.length === 1 ? 'item' : 'items'}`}
        search={{ value: query, onChange: setQuery, label: 'Search items', disabled: ordering }}
        action={<AppLink href={`${BASE}/new`} className="btn btn--primary btn--sm"><Icon name="plus" />New</AppLink>}
        filters={!ordering && (
          <>
            <label className="lp__filter"><span className="label">Category</span>
              <select className="input input--select input--sm" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="all">All categories</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name.en}</option>)}
              </select>
            </label>
            <label className="lp__filter"><span className="label">Status</span>
              <select className="input input--select input--sm" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="all">All</option>
                <option value="open">Open</option>
                <option value="bought">Bought</option>
              </select>
            </label>
          </>
        )}
        toolbar={all.length > 1 && (
          <button type="button" className="link lp__mode" aria-pressed={ordering} onClick={() => { setOrdering(!ordering); setQuery(''); setCategory('all'); setStatus('all'); }}>
            {ordering ? 'Done' : <><Icon name="reorder" />Reorder</>}
          </button>
        )}
        state={state}
        empty={{ title: 'No items yet.', body: 'Add what the team needs this season and it joins the donation catalogue.' }}
        noResults="No item matches. Try another category or status, or clear the search."
        onRetry={() => void q.refetch()}
      >
        {(ordering ? all : shown).map((i, n, arr) => [
          caption(arr, n) ? <li key={`${i.id}-cap`} className="don-cap" aria-hidden="true">{caption(arr, n)}</li> : null,
          ordering ? (
          <li key={i.id} className="lrow lrow--order">
            <Thumb src={i.image} />
            <span className="lrow__text"><span className="lrow__name">{i.name.en}</span><span className="lrow__meta">{i.highlight ? `Highlighted · ${n + 1}` : `Position ${n + 1}`}</span></span>
            <button type="button" className="iconbtn iconbtn--sm" data-act={`${i.id}:up`} aria-label={`Move ${i.name.en} up`} disabled={n === 0 || n === hot} onClick={() => move(n, n - 1)}><Icon name="up" /></button>
            <button type="button" className="iconbtn iconbtn--sm" data-act={`${i.id}:down`} aria-label={`Move ${i.name.en} down`} disabled={n === all.length - 1 || n === hot - 1} onClick={() => move(n, n + 1)}><Icon name="down" /></button>
          </li>
        ) : (
          <ListRow key={i.id} href={`${BASE}/${i.id}`} selected={selected === i.id} thumb={<Thumb src={i.image} />} name={i.name.en} meta={meta(i)} />
        )])}
        <li className="sr-only" role="status" aria-live="polite">{note}</li>
      </ListPane>
    }>
      <Outlet />
    </MasterDetail>
  );
}

export function ItemsIndex() {
  return <EditorEmpty text="Pick an item to edit it, or add a new one." action={<AppLink href={`${BASE}/new`} className="btn btn--primary"><Icon name="plus" />New item</AppLink>} />;
}
