import { useMemo, useRef, useState } from 'react';
import { AiTag, Icon, Tag } from '@brickbot/ui';
import { useEventFeed, useParts, useSession } from '../lib/data/hooks';
import type { StockEvent } from '../lib/data';
import { daysBetween, initials, relativeTime, who } from '../lib/format';
import { VERB_GROUPS, describeEvent } from '../lib/history';
import type { VerbGroup } from '../lib/history';
import { AppLink } from '../components/AppLink';
import { PageHeader } from '../components/PageHeader';

function dayCaption(iso: string): string {
  const n = daysBetween(new Date(iso), new Date());
  if (n <= 0) return 'Today';
  if (n === 1) return 'Yesterday';
  return new Date(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function History() {
  const me = useSession().data?.email ?? '';
  const [actor, setActor] = useState('');
  const [group, setGroup] = useState<VerbGroup | ''>('');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const onType = (v: string) => { setText(v); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setQ(v.trim()), 250); };

  const verbs = group ? VERB_GROUPS.find((g) => g.id === group)?.verbs : undefined;
  const feed = useEventFeed({ actor: actor || undefined, verbs, q: q || undefined });
  const live = useParts().data;
  const existing = useMemo(() => new Set((live ?? []).map((p) => p.id)), [live]);

  const rows = useMemo(() => {
    const seen = new Set<number>();
    return (feed.data?.pages.flat() ?? []).filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));
  }, [feed.data]);

  // The member menu lists everyone seen so far, so picking one doesn't empty the menu of the others.
  const [members, setMembers] = useState<string[]>([]);
  const known = useMemo(() => [...new Set([...members, ...rows.map((e) => e.actorEmail).filter((a): a is string => !!a), ...(actor ? [actor] : [])])].sort(), [members, rows, actor]);
  if (known.length !== members.length) setMembers(known);

  const groups = useMemo(() => {
    const out: { caption: string; items: StockEvent[] }[] = [];
    for (const e of rows) {
      const c = dayCaption(e.at);
      const last = out[out.length - 1];
      if (last?.caption === c) last.items.push(e); else out.push({ caption: c, items: [e] });
    }
    return out;
  }, [rows]);

  const filtered = !!(actor || group || q);
  const clear = () => { setActor(''); setGroup(''); setText(''); setQ(''); };

  return (
    <>
      <PageHeader sub={feed.data ? `${rows.length}${feed.hasNextPage ? '+' : ''} ${rows.length === 1 ? 'change' : 'changes'}${filtered ? ' match' : ''}` : null} />
      <section className="pg pg--wide" aria-label="History">
        <form className="hist__tools" role="search" aria-label="Filter the history" onSubmit={(e) => e.preventDefault()}>
          <div className="lp__search hist__q">
            <Icon name="search" />
            <input className="input input--search" type="search" value={text} onChange={(e) => onType(e.target.value)} placeholder="Search by part name…" aria-label="Search the history by part name" enterKeyHint="search" autoComplete="off" />
          </div>
          <select className="input input--select input--sm" aria-label="Show changes by" value={actor} onChange={(e) => setActor(e.target.value)}>
            <option value="">Everyone</option>
            {known.map((m) => <option key={m} value={m}>{who(m, me) === 'You' ? `${m} (You)` : m}</option>)}
          </select>
          <select className="input input--select input--sm" aria-label="Kind of change" value={group} onChange={(e) => setGroup(e.target.value as VerbGroup | '')}>
            <option value="">All changes</option>
            {VERB_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
          {filtered && <button type="button" className="btn btn--ghost btn--sm hist__clear" onClick={clear}>Clear filters</button>}
        </form>

        {feed.isPending && <div aria-busy="true" aria-label="Loading history">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton hrow-skel" style={{ opacity: 1 - i * 0.16 }} />)}</div>}
        {feed.isError && (
          <div className="notice" role="alert">
            <span>{feed.error instanceof Error ? feed.error.message : 'Couldn’t load the history.'}</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => void feed.refetch()}>Try again</button>
          </div>
        )}
        {feed.isSuccess && rows.length === 0 && (
          <div className="pg__empty">
            <p className="pg__empty-t">{filtered ? 'No change matches' : 'Nothing has happened yet'}</p>
            <p>{filtered ? 'Try another member or kind of change, or search for part of the name.' : 'Counts, moves, imports and edits show up here as the team makes them.'}</p>
            {filtered && <button type="button" className="btn btn--ghost btn--sm" onClick={clear}>Clear filters</button>}
          </div>
        )}
        {groups.map((g) => (
          <div key={g.caption} role="group" aria-label={g.caption}>
            <h2 className="hday label">{g.caption}</h2>
            <ul className="hrows">{g.items.map((e) => <li key={e.id}><HistoryRow e={e} me={me} link={e.partId != null && existing.has(e.partId) ? `/part/${e.partId}` : null} /></li>)}</ul>
          </div>
        ))}
        {rows.length > 0 && (
          <div className="hist__more">
            {feed.hasNextPage
              ? <button type="button" className="btn btn--ghost btn--sm" disabled={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>{feed.isFetchingNextPage ? <><span className="spin spin--sm" aria-hidden="true" />Loading</> : 'Load more'}</button>
              : <p className="hist__end">That is everything{filtered ? ' that matches' : ''}.</p>}
          </div>
        )}
      </section>
    </>
  );
}

function HistoryRow({ e, me, link }: { e: StockEvent; me: string; link: string | null }) {
  const line = describeEvent(e);
  const name = who(e.actorEmail, me);
  const inner = (
    <>
      <span className="tile" aria-hidden="true">{e.actorEmail ? initials(e.actorEmail) : '?'}</span>
      <span className="hrow__text">
        <b className="hrow__who">{name}</b>{e.viaAi && <AiTag by={e.viaAi} />}
        <span className="hrow__what"> {line.what}</span>
      </span>
      <Tag>{line.tag}</Tag>
      <time className="hrow__tm tnum" dateTime={e.at}>{relativeTime(e.at)}</time>
      <Icon name="arrow" className="i hrow__arrow" />
    </>
  );
  return link
    ? <AppLink href={link} className="hrow" data-link="">{inner}</AppLink>
    : <div className="hrow">{inner}</div>;
}
