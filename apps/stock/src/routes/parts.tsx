import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { Icon, useMedia } from '@brickbot/ui';
import { STATUSES, STATUS_LABEL } from '../lib/data';
import type { Part, Status } from '../lib/data';
import { useParts } from '../lib/data/hooks';
import { useShell } from '../lib/shell';
import { usePartNav } from '../lib/nav';
import { AppLink } from '../components/AppLink';
import { BottomSheet } from '../components/BottomSheet';
import { DownloadCsv } from '../components/DownloadCsv';
import { PageHeader } from '../components/PageHeader';
import { LeaveDialog, PartEditor } from '../components/PartEditor';
import { PartRow } from '../components/PartRow';
import { useCountDraft } from '../lib/useCountDraft';

/** The list's state lives in the URL, so a search or a filter survives a reload, a share and the Back button. */
export interface PartsSearch { q?: string; type?: string; status?: Status }
export const validatePartsSearch = (s: Record<string, unknown>): PartsSearch => ({
  q: typeof s.q === 'string' && s.q.trim() ? s.q : undefined,
  type: typeof s.type === 'string' && s.type ? s.type : undefined,
  status: STATUSES.includes(s.status as Status) ? (s.status as Status) : undefined,
});

const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const NO_TYPE = '-';

function matches(p: Part, q: string): boolean {
  if (!q) return true;
  const hay = fold([p.name, p.typeName ?? '', p.location ?? ''].join(' '));
  return fold(q).split(/\s+/).filter(Boolean).every((t) => hay.includes(t));
}

export function Parts() {
  const { openAdd } = useShell();
  const search = useSearch({ strict: false }) as PartsSearch;
  const params = useParams({ strict: false }) as { id?: string };
  const navigate = useNavigate();
  const split = useMedia('(min-width: 1200px)');
  const parts = useParts();
  const openPart = usePartNav();
  const selectedId = params.id ? Number(params.id) : null;

  const q = search.q ?? '';
  const [text, setText] = useState(q);
  useEffect(() => { setText(q); }, [q]);
  // Typing is debounced into the URL (and replaces the entry, so Back doesn't step through every letter).
  const timer = useRef<number | undefined>(undefined);
  const setSearch = (patch: Partial<PartsSearch>, replace = true) =>
    void navigate({ to: '.', search: ((prev: PartsSearch) => ({ ...prev, ...patch })) as never, replace } as never);
  const onType = (v: string) => {
    setText(v);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSearch({ q: v.trim() ? v : undefined }), 250);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const all = useMemo(() => parts.data ?? [], [parts.data]);
  const found = useMemo(() => all.filter((p) => matches(p, q)), [all, q]);
  const ofType = (p: Part, type?: string) => !type || (type === NO_TYPE ? p.typeId == null : p.typeName === type);
  const ofStatus = (p: Part, status?: Status) => !status || p.buckets.some((b) => b.status === status && b.quantity > 0);
  // Each select's counts follow the search and the other select.
  const byStatus = found.filter((p) => ofStatus(p, search.status));
  const byType = found.filter((p) => ofType(p, search.type));
  const shown = byType.filter((p) => ofStatus(p, search.status)).sort((a, b) => collator.compare(a.name, b.name));
  const typeNames = useMemo(() => [...new Set(all.map((p) => p.typeName).filter((n): n is string => !!n))].sort((a, b) => collator.compare(a, b)), [all]);
  const untyped = byStatus.filter((p) => p.typeId == null).length;
  const pieces = all.reduce((s, p) => s + p.total, 0);
  const selected = selectedId != null ? all.find((p) => p.id === selectedId) : undefined;
  const draft = useCountDraft(selected);

  // Row hrefs keep the list's search.
  const qs = (() => {
    const u = new URLSearchParams();
    if (search.q) u.set('q', search.q);
    if (search.type) u.set('type', search.type);
    if (search.status) u.set('status', search.status);
    const s = u.toString();
    return s ? `?${s}` : '';
  })();

  const sub = parts.data ? <><b>{all.length}</b> {all.length === 1 ? 'part' : 'parts'} · <b>{pieces}</b> {pieces === 1 ? 'piece' : 'pieces'}</> : null;
  const filtered = !!(q || search.type || search.status);
  const detailOpen = selectedId != null;

  const list = (
    <div className="lp">
      <div className="lp__tools">
        <div className="lp__search">
          <Icon name="search" />
          <input className="input input--search" type="search" value={text} onChange={(e) => onType(e.target.value)} placeholder="Search parts, types, shelves…" aria-label="Search parts, types and shelves" enterKeyHint="search" autoComplete="off" />
        </div>
        <div className="lp__selects">
          <select className="input input--select" aria-label="Type" value={search.type ?? ''} onChange={(e) => setSearch({ type: e.target.value || undefined })}>
            <option value="">All types ({byStatus.length})</option>
            {typeNames.map((n) => <option key={n} value={n}>{n} ({byStatus.filter((p) => p.typeName === n).length})</option>)}
            {(untyped > 0 || search.type === NO_TYPE) && <option value={NO_TYPE}>No type ({untyped})</option>}
            {/* A filter left in the address after a type was renamed or deleted still shows in the box. */}
            {search.type && search.type !== NO_TYPE && !typeNames.includes(search.type) && <option value={search.type}>{search.type} (0)</option>}
          </select>
          <select className="input input--select" aria-label="Status" value={search.status ?? ''} onChange={(e) => setSearch({ status: (e.target.value || undefined) as Status | undefined })}>
            <option value="">Any status ({byType.length})</option>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]} ({byType.filter((p) => ofStatus(p, s)).length})</option>)}
          </select>
        </div>
        <p className="lp__count" aria-live="polite">{parts.data && filtered ? `${shown.length} of ${all.length} parts` : ''}</p>
      </div>

      {parts.isPending && <div aria-busy="true" aria-label="Loading parts">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton prow-skel" />)}</div>}
      {parts.isError && (
        <div className="notice" role="alert">
          <span>{parts.error instanceof Error ? parts.error.message : 'Couldn’t load the parts.'}</span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => void parts.refetch()}>Try again</button>
        </div>
      )}
      {parts.data && all.length === 0 && (
        <div className="lp__empty">
          <p className="lp__empty-t">No parts yet</p>
          <p>Add the first one, or bring in a whole delivery from a CSV file.</p>
          <div className="lp__empty-acts">
            <button type="button" className="btn btn--ghost" onClick={openAdd}><Icon name="plus" />Add part</button>
            <AppLink href="/shipments" className="btn btn--ghost">Import CSV</AppLink>
          </div>
        </div>
      )}
      {parts.data && all.length > 0 && shown.length === 0 && (
        <div className="lp__empty">
          <p className="lp__empty-t">{q ? `Nothing matches “${q}”` : 'No parts match'}</p>
          <p>Check the spelling, or look under another type or status.</p>
          <button type="button" className="btn btn--ghost btn--sm lp__clear" onClick={() => { setText(''); void navigate({ to: '.', search: {} as never, replace: true } as never); }}>Clear search and filters</button>
        </div>
      )}
      {shown.length > 0 && (
        <ul className="lp__rows prows" aria-label="Parts">
          {shown.map((p) => <PartRow key={p.id} part={p} href={`/part/${p.id}${qs}`} current={p.id === selectedId} />)}
        </ul>
      )}
    </div>
  );

  const gone = detailOpen && parts.data && !selected;
  const editor = selected
    ? <PartEditor key={selected.id} part={selected} variant={split ? 'panel' : 'sheet'} draft={draft} />
    : gone
      ? <div className="ed-empty"><p className="ed-empty__t">That part isn’t here any more</p><p>Someone may have deleted or merged it.</p><AppLink href={`/${qs}`} className="link ed-empty__back"><Icon name="arrow" className="i flip" />Back to Parts</AppLink></div>
      : <div className="skeleton pe-skel" aria-busy="true" />;

  return (
    <>
      <PageHeader
        sub={sub}
        actions={<><DownloadCsv /><button type="button" className="btn btn--ghost" onClick={openAdd}><Icon name="plus" />Add part</button></>}
      />
      <div className="md" data-view={split && detailOpen ? 'detail' : 'list'}>
        <div className="md__list">{list}</div>
        {split && (
          <div className="md__detail">
            {detailOpen
              ? <div className="ed">{editor}</div>
              : <div className="ed-empty"><p className="ed-empty__t">Pick a part</p><p>Take, return or count its pieces here.</p></div>}
          </div>
        )}
      </div>
      {!split && detailOpen && (
        <BottomSheet key={selectedId} label={selected?.name ?? 'Part'} onClose={() => openPart(null)}>
          <div className="ed">{editor}</div>
        </BottomSheet>
      )}
      {selected && <LeaveDialog name={selected.name} draft={draft} />}
    </>
  );
}
