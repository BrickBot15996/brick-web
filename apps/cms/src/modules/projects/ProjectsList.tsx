import { useMemo, useState } from 'react';
import { Outlet, useRouterState } from '@tanstack/react-router';
import { useProjects, useReorderProjects } from './data/hooks';
import { useUrlState } from '../../lib/url-state';
import { AppLink } from '../../components/AppLink';
import { Icon } from '@brickbot/ui';
import { EditorEmpty, ListPane, ListRow, MasterDetail, ReorderRow, useReorder, Thumb } from '../../components/edit';
import type { ListState } from '../../components/edit';

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const host = (u: string) => { try { return new URL(u).host; } catch { return u; } };
const teamLogo = 'brand/logo.svg';

// ───────── list ─────────

export function ProjectsLayout() {
  const q = useProjects();
  const reorder = useReorderProjects();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const selected = pathname.startsWith('/projects/') ? decodeURIComponent(pathname.slice('/projects/'.length).replace(/\/$/, '')) : null;
  const [{ q: query }, setUrl] = useUrlState('/projects', { q: '' });
  const setQuery = (v: string) => setUrl({ q: v });
  const [ordering, setOrdering] = useState(false);
  const [note, setNote] = useState('');

  const all = q.data ?? [];
  const shown = useMemo(() => {
    const n = norm(query.trim());
    return n ? all.filter((p) => norm(`${p.name.en} ${p.name.ro} ${p.slug}`).includes(n)) : all;
  }, [all, query]);
  const state: ListState = q.isPending ? 'loading' : q.isError ? 'error' : all.length === 0 ? 'empty' : shown.length === 0 ? 'noresults' : 'ready';

  const order = useReorder(all.map((p) => p.id), (ids) => reorder.mutateAsync(ids));
  const ordered = order.ids.map((id) => all.find((p) => p.id === id)!);
  const move = (from: number, to: number) => {
    order.move(from, to);
    setNote(`${ordered[from].name.en} moved to position ${to + 1} of ${all.length}.`);
  };

  return (
    <MasterDetail base="/projects" list={
      <ListPane
        title="Projects"
        count={`${shown.length} ${shown.length === 1 ? 'project' : 'projects'}`}
        search={{ value: query, onChange: setQuery, label: 'Search projects', disabled: ordering }}
        action={<AppLink href="/projects/new" className="btn btn--primary btn--sm"><Icon name="plus" />New</AppLink>}
        toolbar={all.length > 1 && (
          <button type="button" className="btn btn--ghost btn--sm lp__mode" aria-pressed={ordering} onClick={() => { setOrdering(!ordering); setQuery(''); }}>
            {ordering ? 'Done' : <><Icon name="reorder" />Reorder</>}
          </button>
        )}
        state={state}
        empty={{ title: 'No projects yet.', body: 'Add the first one and it shows up in the Projects grid on the website.' }}
        noResults={`No project matches “${query.trim()}”.`}
        onRetry={() => void q.refetch()}
      >
        {(ordering ? ordered : shown).map((p, i) => ordering ? (
          <ReorderRow key={p.id} name={p.name.en} index={i} count={all.length} onMove={move}>
            <Thumb src={p.logo ?? teamLogo} />
            <span className="lrow__text"><span className="lrow__name">{p.name.en}</span><span className="lrow__meta">Position {i + 1}</span></span>
          </ReorderRow>
        ) : (
          <ListRow key={p.id} href={`/projects/${p.id}`} selected={selected === p.id} thumb={<Thumb src={p.logo ?? teamLogo} />} name={p.name.en} meta={p.external ? `Links to ${host(p.external)}` : `/${p.slug}`} />
        ))}
        {order.error && <li className="field__error" role="alert">{order.error}</li>}
        <li className="sr-only" role="status" aria-live="polite">{note}</li>
      </ListPane>
    }>
      <Outlet />
    </MasterDetail>
  );
}

export function ProjectsIndex() {
  return <EditorEmpty text="Pick a project to edit it, or add a new one." action={<AppLink href="/projects/new" className="btn btn--primary"><Icon name="plus" />New project</AppLink>} />;
}
