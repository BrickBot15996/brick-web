import { useMemo, useState } from 'react';
import { Outlet, useRouterState } from '@tanstack/react-router';
import { usePosts, useReorderTopics, useTopics } from './data/hooks';
import { useUrlState } from '../../lib/url-state';
import { AppLink } from '../../components/AppLink';
import { Icon } from '@brickbot/ui';
import { EditorEmpty, ListPane, ListRow, MasterDetail, ReorderRow, useReorder } from '../../components/edit';
import type { ListState } from '../../components/edit';

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
export const TOPICS_BASE = '/blog/topics';

/** How many posts carry each topic id. */
export function useTopicCounts(): Record<string, number> {
  const posts = usePosts().data ?? [];
  return useMemo(() => {
    const n: Record<string, number> = {};
    for (const p of posts) for (const t of p.topics) n[t] = (n[t] ?? 0) + 1;
    return n;
  }, [posts]);
}
export const countLabel = (n: number) => `${n} ${n === 1 ? 'post' : 'posts'}`;

export function TopicsLayout() {
  const q = useTopics();
  const counts = useTopicCounts();
  const reorder = useReorderTopics();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const selected = pathname.startsWith(`${TOPICS_BASE}/`) && !pathname.endsWith('/new') ? decodeURIComponent(pathname.slice(TOPICS_BASE.length + 1).replace(/\/$/, '')) : null;
  const [{ q: query }, setUrl] = useUrlState(TOPICS_BASE, { q: '' });
  const setQuery = (v: string) => setUrl({ q: v });
  const [ordering, setOrdering] = useState(false);
  const [note, setNote] = useState('');
  const all = q.data ?? [];

  const shown = useMemo(() => {
    const n = norm(query.trim());
    return n ? all.filter((t) => norm(`${t.name.en} ${t.name.ro} ${t.slug}`).includes(n)) : all;
  }, [all, query]);
  const state: ListState = q.isPending ? 'loading' : q.isError ? 'error' : all.length === 0 ? 'empty' : shown.length === 0 ? 'noresults' : 'ready';

  const order = useReorder(all.map((t) => t.id), (ids) => reorder.mutateAsync(ids));
  const ordered = order.ids.map((id) => all.find((t) => t.id === id)!);
  const move = (from: number, to: number) => {
    order.move(from, to);
    setNote(`${ordered[from].name.en} moved to position ${to + 1} of ${all.length}.`);
  };

  return (
    <MasterDetail base={TOPICS_BASE} list={
      <ListPane
        title="Topics"
        count={`${shown.length} ${shown.length === 1 ? 'topic' : 'topics'}`}
        search={{ value: query, onChange: setQuery, label: 'Search topics', disabled: ordering }}
        action={<AppLink href={`${TOPICS_BASE}/new`} className="btn btn--primary btn--sm"><Icon name="plus" />New</AppLink>}
        toolbar={all.length > 1 && (
          <button type="button" className="btn btn--ghost btn--sm lp__mode" aria-pressed={ordering} onClick={() => { setOrdering(!ordering); setQuery(''); }}>
            {ordering ? 'Done' : <><Icon name="reorder" />Reorder</>}
          </button>
        )}
        state={state}
        empty={{ title: 'No topics yet.', body: 'Posts need at least one topic to go live. Add the first one.' }}
        noResults={`No topic matches “${query.trim()}”.`}
        onRetry={() => void q.refetch()}
      >
        {(ordering ? ordered : shown).map((t, i) => ordering ? (
          <ReorderRow key={t.id} name={t.name.en} index={i} count={all.length} onMove={move}>
            <span className="lrow__text"><span className="lrow__name">{t.name.en}</span><span className="lrow__meta">Position {i + 1}</span></span>
          </ReorderRow>
        ) : (
          <ListRow key={t.id} href={`${TOPICS_BASE}/${t.id}`} selected={selected === t.id} thumb={<span className="thumb thumb--dark blog-tpos tnum" aria-hidden="true">{t.order + 1}</span>} name={t.name.en} meta={`${t.name.ro || 'No Romanian'} · ${countLabel(counts[t.id] ?? 0)}`} />
        ))}
        {order.error && <li className="field__error" role="alert">{order.error}</li>}
        <li className="sr-only" role="status" aria-live="polite">{note}</li>
      </ListPane>
    }>
      <Outlet />
    </MasterDetail>
  );
}

export function TopicsIndex() {
  return <EditorEmpty text="Pick a topic to edit it, or add a new one." action={<AppLink href={`${TOPICS_BASE}/new`} className="btn btn--primary"><Icon name="plus" />New topic</AppLink>} />;
}
