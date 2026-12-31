import { useMemo, useState } from 'react';
import { Outlet, useRouterState } from '@tanstack/react-router';
import { Icon } from '@brickbot/ui';
import { AppLink } from '../../components/AppLink';
import { EditorEmpty, ListPane, ListRow, MasterDetail, Thumb } from '../../components/edit';
import type { ListState } from '../../components/edit';
import { useStories } from './data/hooks';
import { storyText } from './data/search';
import type { Story } from './data/types';

const BASE = '/coverage';
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const month = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', month: 'short', year: 'numeric' });
const meta = (s: Story) => `${s.featured ? 'Featured · ' : ''}${month(s.articles[0].date)} · ${s.articles.length} ${s.articles.length === 1 ? 'article' : 'articles'}`;

export function StoriesLayout() {
  const q = useStories();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const selected = pathname.startsWith(`${BASE}/`) ? decodeURIComponent(pathname.slice(BASE.length + 1).replace(/\/$/, '')) : null;
  const [query, setQuery] = useState('');
  const all = q.data ?? [];
  const shown = useMemo(() => {
    const n = norm(query.trim());
    return n ? all.filter((s) => norm(storyText(s)).includes(n)) : all;
  }, [all, query]);
  const state: ListState = q.isPending ? 'loading' : q.isError ? 'error' : all.length === 0 ? 'empty' : shown.length === 0 ? 'noresults' : 'ready';
  return (
    <MasterDetail base={BASE} list={
      <ListPane
        title="In the press"
        count={`${shown.length} ${shown.length === 1 ? 'story' : 'stories'}, newest first`}
        search={{ value: query, onChange: setQuery, label: 'Search stories, outlets and headlines' }}
        action={<AppLink href={`${BASE}/new`} className="btn btn--primary btn--sm"><Icon name="plus" />New</AppLink>}
        state={state}
        empty={{ title: 'No stories yet.', body: 'Add what the press wrote about the team, with a link to every article.' }}
        noResults={`No story matches “${query.trim()}”.`}
        onRetry={() => void q.refetch()}
      >
        {shown.map((s) => <ListRow key={s.id} href={`${BASE}/${s.id}`} selected={selected === s.id} thumb={<Thumb src={s.photo} fit="cover" />} name={s.title.en} meta={meta(s)} />)}
      </ListPane>
    }>
      <Outlet />
    </MasterDetail>
  );
}

export function StoriesIndex() {
  return <EditorEmpty text="Pick a story to edit it, or add a new one." action={<AppLink href={`${BASE}/new`} className="btn btn--primary"><Icon name="plus" />New story</AppLink>} />;
}
