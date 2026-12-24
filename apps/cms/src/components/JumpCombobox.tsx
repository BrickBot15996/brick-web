import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { searchPlaces, useSearch } from '../lib/data/search';
import { hasCms, moduleById, modulesFor } from '../lib/modules';
import type { Session } from '../lib/data';
import { useGo } from '../lib/nav';
import { Icon, WIDE, useMedia } from '@brickbot/ui';
import type { IconName } from '@brickbot/ui';

interface Option { id: string; label: string; hint: string; icon: IconName; href?: string; action?: 'publish' }
interface Group { id: string; label: string; options: Option[] }

/** Dispatched by the ⌘K / "/" shortcut: the inline field takes focus, selects its text and drops its results. */
export const JUMP_FOCUS = 'brickbot:jump-focus';

/** The modifier the shortcut hint shows. */
export const MOD_KEY = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl';

/** The options for a query: places (modules, tabs, sections), items (projects, sponsors, posts, seasons), actions. Permission-filtered. */
function useJumpGroups(query: string, session: Session): { groups: Group[]; searching: boolean } {
  const q = query.trim().toLowerCase();
  const search = useSearch(query, session);
  return useMemo(() => {
    const groups: Group[] = [];
    // Items come from the modules' search providers (the aggregator already limits them to what the member may use).
    const found = q ? search.data ?? [] : [];
    const places = q
      ? searchPlaces(q, session.permissions).slice(0, found.length ? 6 : 10)
      : modulesFor(session.permissions).filter((m) => m.id !== 'home').map((m) => ({ label: m.label, hint: m.blurb, href: m.path, icon: m.icon, rank: 0 }));
    const hits = found.filter((h) => !places.some((p) => p.href === h.href));

    const placeGroup: Group | null = places.length ? { id: 'places', label: 'Pages', options: places.map((p, i) => ({ id: `p-${i}`, label: p.label, hint: p.hint, icon: p.icon, href: p.href })) } : null;
    const itemGroup: Group | null = hits.length ? { id: 'items', label: 'Items', options: hits.map((h) => ({ id: `i-${h.module}-${h.id}`, label: h.label, hint: h.hint, icon: moduleById(h.module)?.icon ?? 'arrow', href: h.href })) } : null;
    // A page whose name or keyword starts with the query leads: typing "blog" goes to BrickLog. Otherwise the real items do.
    const placesLead = !q || (places[0]?.rank ?? 9) <= 1;
    for (const g of placesLead ? [placeGroup, itemGroup] : [itemGroup, placeGroup]) if (g) groups.push(g);

    if (q && hasCms(session.permissions) && ['publish', 'go live', 'deploy', 'build', 'publica'].some((k) => k.startsWith(q))) {
      groups.push({ id: 'actions', label: 'Actions', options: [{ id: 'a-publish', label: 'Publish', hint: 'Make saved changes live', icon: 'bolt', action: 'publish' }] });
    }
    return { groups, searching: !!q && search.isFetching && !search.data };
  }, [q, session.permissions, search.data, search.isFetching]);
}

/**
 * The jump field: one component for the inline field on Home and the ⌘K overlay. Accessible combobox: the input owns
 * focus, the listbox is reached with arrow keys (aria-activedescendant), Enter opens, Esc closes.
 */
export function JumpCombobox({ session, variant, autoFocus, onClose, onPublish, inputRef }: {
  session: Session;
  variant: 'inline' | 'overlay';
  autoFocus?: boolean;
  onClose?: () => void;
  onPublish: () => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [summoned, setSummoned] = useState(false);
  const own = useRef<HTMLInputElement>(null);
  const input = inputRef ?? own;
  const listId = useId();
  const go = useGo();
  const narrow = !useMedia(WIDE);
  const { groups, searching } = useJumpGroups(query, session);
  const flat = useMemo(() => groups.flatMap((g) => g.options), [groups]);
  const typed = query.trim().length > 0;
  // Inline: the list drops down only while typing. Overlay: always open, an empty query lists the modules.
  const open = variant === 'overlay' || ((typed || summoned) && !dismissed);
  const optId = (i: number) => `${listId}-o${i}`;

  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => {
    if (variant !== 'inline') return;
    const summon = () => { setDismissed(false); setSummoned(true); input.current?.focus(); input.current?.select(); };
    window.addEventListener(JUMP_FOCUS, summon);
    return () => window.removeEventListener(JUMP_FOCUS, summon);
  }, [variant, input]);
  useEffect(() => { if (autoFocus) input.current?.focus(); }, [autoFocus, input]);
  useEffect(() => {
    if (open) document.getElementById(optId(active))?.scrollIntoView({ block: 'nearest' });
  }, [active, open]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (o: Option | undefined) => {
    if (!o) return;
    onClose?.();
    setQuery('');
    if (o.action === 'publish') onPublish();
    else if (o.href) go(o.href);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setDismissed(false);
      if (!flat.length) return;
      setActive((i) => (e.key === 'ArrowDown' ? (i + 1) % flat.length : (i - 1 + flat.length) % flat.length));
    } else if (e.key === 'Enter') {
      if (open && flat.length) { e.preventDefault(); choose(flat[active]); }
    } else if (e.key === 'Escape') {
      if (variant === 'overlay') { e.preventDefault(); onClose?.(); }
      else if (typed) { e.preventDefault(); if (open) setDismissed(true); else setQuery(''); }
    } else if (e.key === 'Tab' && variant === 'overlay') {
      e.preventDefault();
    }
  };

  let n = -1;

  return (
    <div className={`jump jump--${variant}`}>
      <div className="cmd">
        <Icon name="search" className="i cmd__icon" />
        <input
          ref={input}
          className="cmd__input"
          type="text"
          role="combobox"
          aria-label="Search pages, posts, sponsors and seasons"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && flat.length ? optId(active) : undefined}
          placeholder={narrow ? 'Search…' : 'Search pages, posts, sponsors, seasons…'}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="go"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setDismissed(false); }}
          onKeyDown={onKey}
          onBlur={() => setSummoned(false)}
        />
        <span className="kbd" aria-hidden="true">
          <kbd>{MOD_KEY}</kbd><kbd>K</kbd>
        </span>
      </div>
      <div className="jump__list" id={listId} role="listbox" aria-label="Results" hidden={!open}>
        {groups.map((g) => (
          <div key={g.id} role="group" aria-labelledby={`${listId}-${g.id}`}>
            <div className="jump__group label" id={`${listId}-${g.id}`}>{g.label}</div>
            {g.options.map((o) => {
              n += 1;
              const i = n;
              return (
                <div
                  key={o.id}
                  id={optId(i)}
                  role="option"
                  aria-selected={i === active}
                  className="opt"
                  onPointerMove={() => i !== active && setActive(i)}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => choose(o)}
                >
                  <Icon name={o.icon} className="i opt__icon" />
                  <span className="opt__label">{o.label}</span>
                  <span className="opt__hint">{o.hint}</span>
                  <Icon name="arrow" className="i opt__arrow" />
                </div>
              );
            })}
          </div>
        ))}
        {!flat.length && (
          <p className="jump__empty">{searching ? 'Searching…' : <>Nothing matches <b>{query.trim()}</b>. Try a page name, a sponsor or a post title.</>}</p>
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">{open ? (flat.length ? `${flat.length} results` : searching ? '' : 'No results') : ''}</p>
    </div>
  );
}
