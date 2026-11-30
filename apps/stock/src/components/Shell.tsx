import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useRouterState } from '@tanstack/react-router';
import { Icon, Tag, WIDE, useMedia } from '@brickbot/ui';
import { cdn } from '../lib/cdn';
import { stock } from '../lib/data';
import type { Session } from '../lib/data';
import { useRealtime } from '../lib/data/hooks';
import { useDownloadCsv } from './DownloadCsv';
import { initials } from '../lib/format';
import { Glyph } from '../lib/icons';
import { MODULES, moduleForPath } from '../lib/modules';
import type { StockModule } from '../lib/modules';
import { ShellContext } from '../lib/shell';
import { AppLink } from './AppLink';
import { AddPartDialog } from './AddPartDialog';

const AUTH = import.meta.env.VITE_AUTH_URL;
const brand = { '--logomark': `url(${cdn('brand/logo.svg')})`, '--wordmark': `url(${cdn('brand/wordmark.svg')})` } as CSSProperties;

/** Shown only while the in-memory preview api is active, so made-up records are never mistaken for real ones. */
function SampleData() {
  if (!stock.preview) return null;
  return <span className="sample" title="Preview mode: this is sample data. Nothing here is saved to the team’s database."><Tag>Sample data</Tag></span>;
}

/** The connection lamp: lit solid when the realtime channel is subscribed, faint when not. */
function Lamp({ live }: { live: boolean }) {
  return (
    <span className="conn" role="status" title={live ? 'Changes from teammates appear as they happen.' : 'Not connected. What you see may be out of date.'}>
      <span className={`led${live ? '' : ' led--idle'}`} aria-hidden="true" />
      <b>{live ? 'Live' : 'Offline'}</b>
    </span>
  );
}

export function Shell({ session, children }: { session: Session; children: ReactNode }) {
  const wide = useMedia(WIDE);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [headerSub, setHeaderSub] = useState<HTMLElement | null>(null);
  const [headerActions, setHeaderActions] = useState<HTMLElement | null>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const main = useRef<HTMLElement>(null);
  const lastModule = useRef(moduleForPath(pathname)?.id);
  const connection = useRealtime(true);

  const openAdd = useCallback(() => { setSheetOpen(false); setAddOpen(true); }, []);
  const api = useMemo(() => ({ session, connection, openAdd, headerSub, headerActions }), [session, connection, openAdd, headerSub, headerActions]);
  const mod = moduleForPath(pathname);

  // Moving to another screen puts focus on the page, so keyboard and screen-reader users start at its top.
  // (Opening or closing a part inside Parts keeps focus where it is: the sheet manages its own.)
  useEffect(() => {
    if (lastModule.current === mod?.id) return;
    lastModule.current = mod?.id;
    setSheetOpen(false);
    const a = document.activeElement;
    if (!(a && a !== document.body && main.current?.contains(a) && !a.closest('[role=dialog]'))) main.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [mod?.id]);

  useEffect(() => { if (wide) setSheetOpen(false); }, [wide]);

  const live = connection === 'live';
  return (
    <ShellContext.Provider value={api}>
      <div className="app" style={brand}>
        <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus({ preventScroll: true }); }}>Skip to content</a>
        {wide ? <Rail session={session} current={mod?.id} /> : <TopBar onAdd={openAdd} onMenu={() => setSheetOpen(true)} />}
        <main id="main" ref={main} tabIndex={-1} className="main">
          {!wide && (stock.preview || !live) && (
            <div className="pubstrip">{!live && <Lamp live={false} />}<SampleData /></div>
          )}
          {/* The page header row, as in the CMS: the screen's name, a sub line, the page's own actions, and instead of Publish
              the connection lamp (stock is live: every change is saved the moment it is made). */}
          <div className="phead" data-bare={!mod || (mod.id === 'parts' && !wide) ? '' : undefined}>
            <div className="phead__id">
              {mod && <h1 className="phead__title">{mod.label}</h1>}
              <div className="phead__sub" ref={setHeaderSub} />
            </div>
            <div className="phead__actions" ref={setHeaderActions} />
            {wide && <div className="phead__live"><SampleData /><Lamp live={live} /></div>}
          </div>
          {children}
        </main>
        {!wide && sheetOpen && <MenuSheet session={session} current={mod?.id} live={live} onClose={() => setSheetOpen(false)} />}
        {addOpen && <AddPartDialog onClose={() => setAddOpen(false)} />}
      </div>
    </ShellContext.Provider>
  );
}

// ───────── desktop rail ─────────

function Rail({ session, current }: { session: Session; current?: string }) {
  // The rail expands over the page while the mouse rests on it or keyboard focus is inside it ("peek"). The column keeps
  // its width, so the page doesn't move, and the captions stay hidden, so no icon shifts under the pointer.
  const rail = useRef<HTMLElement>(null);
  const hovered = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const [peek, setPeek] = useState(false);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const keyboardInside = () => {
    const a = document.activeElement;
    return !!a && !!rail.current?.contains(a) && a.matches(':focus-visible');
  };
  const enter = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    hovered.current = true;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPeek(true), 140);
  };
  const leave = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    hovered.current = false;
    window.clearTimeout(timer.current);
    if (!keyboardInside()) setPeek(false);
  };
  const focusIn = (e: React.FocusEvent) => { if ((e.target as HTMLElement).matches(':focus-visible')) setPeek(true); };
  const focusOut = (e: React.FocusEvent) => {
    if (!hovered.current && !rail.current?.contains(e.relatedTarget as Node | null)) setPeek(false);
  };
  const item = (m: StockModule) => (
    <AppLink key={m.id} href={m.path} className="ri" aria-label={peek ? undefined : m.label} aria-current={current === m.id ? 'page' : undefined}>
      <Glyph name={m.icon} /><span className="ri__label" aria-hidden={!peek}>{m.label}</span>
    </AppLink>
  );
  return (
    <aside id="rail" ref={rail} className="rail" data-peek={peek ? '' : undefined} aria-label="Screens"
      onPointerEnter={enter} onPointerLeave={leave} onFocus={focusIn} onBlur={focusOut} onKeyDown={(e) => { if (e.key === 'Escape') { window.clearTimeout(timer.current); setPeek(false); } }}>
      <AppLink href="/" className="rail__brand" aria-label="BrickBot Stock home">
        <span className="mark rail__mark" aria-hidden="true" />
        <span className="word rail__word" aria-hidden="true" />
      </AppLink>
      <nav className="rail__nav" aria-label="Stock screens">{MODULES.map(item)}</nav>
      <div className="rail__bot"><AccountMenu session={session} /></div>
    </aside>
  );
}

function AccountMenu({ session }: { session: Session }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  return (
    <div className="acct" ref={wrap} onBlur={(e) => { if (open && !wrap.current?.contains(e.relatedTarget as Node | null) && e.relatedTarget) setOpen(false); }} onKeyDown={(e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const items = Array.from(wrap.current?.querySelectorAll<HTMLElement>('.acct__item') ?? []);
      if (!open) { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); } return; }
      const i = items.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    }}>
      <button ref={btn} type="button" className="acct__btn" aria-expanded={open} aria-controls="acct-menu" aria-label={`Account, ${session.email}`} onClick={() => setOpen((o) => !o)}>
        <span className="tile tile--me" aria-hidden="true">{initials(session.email)}</span>
        <span className="acct__mail" aria-hidden="true">{session.email}</span>
      </button>
      {open && (
        <div className="pop acct__menu" id="acct-menu">
          <p className="acct__email">{session.email}</p>
          <a className="acct__item" href={`${AUTH}/apps`}><Icon name="external" />All team apps</a>
          <button type="button" className="acct__item" onClick={() => void stock.signOut()}><Icon name="signout" />Sign out</button>
        </div>
      )}
    </div>
  );
}

// ───────── phones ─────────

function TopBar({ onAdd, onMenu }: { onAdd: () => void; onMenu: () => void }) {
  return (
    <header className="topbar">
      <AppLink href="/" className="topbar__mark" aria-label="BrickBot Stock home"><span className="mark" aria-hidden="true" /></AppLink>
      <span className="topbar__title">Stock</span>
      <span className="topbar__space" />
      <button type="button" className="btn btn--ghost btn--sm" onClick={onAdd}><Icon name="plus" />Add part</button>
      <button type="button" className="iconbtn" aria-label="Open menu" onClick={onMenu}><Icon name="menu" /></button>
    </header>
  );
}

function MenuSheet({ session, current, live, onClose }: { session: Session; current?: string; live: boolean; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const from = useRef<HTMLElement | null>(null);
  const csv = useDownloadCsv(onClose);

  useEffect(() => {
    from.current = document.activeElement as HTMLElement | null;
    close.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      const el = from.current;
      if (el && document.contains(el)) el.focus();
    };
  }, []);

  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
    if (e.key !== 'Tab') return;
    const f = Array.from(box.current?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)') ?? []);
    if (!f.length) return;
    const a = document.activeElement;
    if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };

  return (
    <>
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Menu" ref={box} onKeyDown={key}>
      <div className="sheet__head">
        <span className="mark sheet__mark" role="img" aria-label="BrickBot" />
        <button ref={close} type="button" className="iconbtn" aria-label="Close menu" onClick={onClose}><Icon name="close" /></button>
      </div>
      <div className="sheet__body">
        {MODULES.map((m) => (
          <AppLink key={m.id} href={m.path} className="sheet__link" aria-current={current === m.id ? 'page' : undefined} onClick={onClose}><Glyph name={m.icon} />{m.label}</AppLink>
        ))}
        <div className="sheet__status"><Lamp live={live} /></div>
        <div className="sheet__tool">
          <button type="button" className="btn btn--ghost btn--sm" disabled={csv.disabled} onClick={csv.ask}><Glyph name="download" />Download CSV</button>
        </div>
        <section className="sheet__acct" aria-label="Account">
          <div className="sheet__me"><span className="tile tile--me" aria-hidden="true">{initials(session.email)}</span><span className="sheet__email">{session.email}</span></div>
          <a className="sheet__link" href={`${AUTH}/apps`}><Icon name="external" />All team apps</a>
          <button type="button" className="sheet__link" onClick={() => void stock.signOut()}><Icon name="signout" />Sign out</button>
        </section>
      </div>
    </div>
    {/* Beside the sheet, not inside it, so the sheet's own Escape and Tab handling doesn't act on the dialog. */}
    {csv.dialog}
    </>
  );
}
