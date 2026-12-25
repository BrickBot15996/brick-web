import { useEffect, useRef, useState } from 'react';
import { useActivity, useSeasons } from '../lib/data/hooks';
import type { ActivityItem } from '../lib/data';
import { dayGroup, initials, relativeTime } from '../lib/format';
import type { DayGroup } from '../lib/format';
import { can, GROUPS, modulesFor, placeName } from '../lib/modules';
import type { Requirement } from '../lib/modules';
import { AiTag, Icon, useMedia } from '@brickbot/ui';
import type { IconName } from '@brickbot/ui';
import { useShell } from '../lib/shell';
import { AppLink } from '../components/AppLink';
import { JumpCombobox } from '../components/JumpCombobox';

export function Home() {
  const { session, setPublishOpen } = useShell();
  const fine = useMedia('(hover: hover) and (pointer: fine)');

  return (
    <div className="col">
      <h1 className="h1">Where to?</h1>
      <JumpCombobox session={session} variant="inline" autoFocus={fine} onPublish={() => setPublishOpen(true)} />
      <Tasks />
      <Places />
      <Lately />
    </div>
  );
}

function Tasks() {
  const { session } = useShell();
  const current = useSeasons().data?.find((s) => s.current)?.id;
  const tasks: [string, string, IconName, Requirement][] = [
    ['New post', '/blog/posts/new', 'blog', 'cms.website'],
    ['Add photos', '/gallery?upload=1', 'gallery', 'cms.website'],
    ['Add a sponsor', '/support/sponsors/new', 'support', 'cms.website'],
    ['Add an event', current ? `/seasons/${current}?event=new` : '/seasons', 'calendar', 'cms.website'],
    ['New short link', '/short-urls/new', 'short', 'cms.links'],
    ['Invite a member', '/admin/users?invite=1', 'users', 'admin'],
  ];
  const mine = tasks.filter((t) => can(session.permissions, t[3]));
  if (!mine.length) return null;
  return (
    <ul className="chips tasks" aria-label="Common tasks">
      {mine.map(([label, href, icon]) => <li key={label}><AppLink href={href} className="chip"><Icon name={icon} />{label}</AppLink></li>)}
    </ul>
  );
}

/** Every page the member may open, grouped as in the sidebar, each saying what is inside. */
function Places() {
  const { session } = useShell();
  const mods = modulesFor(session.permissions).filter((m) => m.id !== 'home');
  // The Media library has no caption of its own; a lone card would leave a row empty, so it closes the first group.
  const lists = GROUPS.filter((g) => g.label).map((g) => ({ ...g, list: mods.filter((m) => m.group === g.id) })).filter((g) => g.list.length);
  lists[0]?.list.push(...mods.filter((m) => m.group === 'general'));
  return (
    <nav className="places" aria-label="All pages">
      {lists.map(({ id, label, list }) => (
        <section key={id}>
          <h2 className="places__cap">{label}</h2>
          <ul className="places__grid">
            {list.map((m) => (
              <li key={m.id}>
                <AppLink href={m.path} className="place">
                  <Icon name={m.icon} />
                  <span><b>{m.label}</b><small>{m.blurb}</small></span>
                </AppLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}

type Scope = 'everyone' | 'me';

function Lately() {
  const { session } = useShell();
  const q = useActivity();
  const [scope, setScope] = useState<Scope>('everyone');
  const heading = useRef<HTMLHeadingElement>(null);

  const items = (q.data ?? []).filter((a) => scope === 'everyone' || a.actorEmail === session.email);
  const groups = (['Today', 'Yesterday', 'Earlier'] as DayGroup[])
    .map((g) => ({ g, items: items.filter((a) => dayGroup(a.at) === g) }))
    .filter((x) => x.items.length);

  return (
    <section className="lately" aria-labelledby="lately-h">
      <div className="lately__head">
        <h2 id="lately-h" className="h2" ref={heading}>Latest changes</h2>
        <div className="seg" role="radiogroup" aria-label="Whose changes">
          {([['everyone', 'Everyone'], ['me', 'Just me']] as const).map(([v, label]) => (
            <label key={v} className="seg__opt">
              <input type="radio" name="scope" value={v} className="sr-only" checked={scope === v} onChange={() => setScope(v)} />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      {q.isPending && <Skeleton />}
      {q.isError && (
        <div className="notice" role="alert">
          <span>Couldn’t load the latest changes.</span>
          <button type="button" className="link" onClick={() => void q.refetch()}>Try again</button>
        </div>
      )}
      {q.isSuccess && groups.length === 0 && (
        <p className="empty">
          {scope === 'me'
            ? 'You haven’t changed anything lately. Open a page above, make an edit, and it will show up here.'
            : 'Nothing has changed lately. When someone edits something, it shows up here.'}
        </p>
      )}
      {groups.map(({ g, items }) => (
        <div key={g} role="group" aria-label={g}>
          <h3 className="day label">{g}</h3>
          <ul className="rows">
            {items.map((a) => <li key={a.id}><Row a={a} me={session.email} /></li>)}
          </ul>
        </div>
      ))}
    </section>
  );
}

function Row({ a, me }: { a: ActivityItem; me: string }) {
  const mine = a.actorEmail === me;
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  return (
    <AppLink href={a.href} className="row">
      <span className="tile" aria-hidden="true">{initials(a.actorEmail)}</span>
      <span className="row__text">
        <b className="row__who">{mine ? 'You' : a.actorEmail}</b>{a.viaAi && <AiTag by={a.viaAi} />}
        <span className="row__what"> {a.action} <b>{a.targetLabel}</b>{a.detail ? ` ${a.detail}` : ''}</span>
      </span>
      <span className="tag">{placeName(a.href, a.module)}</span>
      <time className="tm tnum" dateTime={a.at}>{relativeTime(a.at)}</time>
      <Icon name="arrow" className="i row__arrow" />
    </AppLink>
  );
}

function Skeleton() {
  return (
    <div aria-hidden="true" className="rows">
      {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ opacity: 1 - i * 0.18 }} />)}
    </div>
  );
}
