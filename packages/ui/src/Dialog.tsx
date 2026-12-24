import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

/**
 * A small accessible modal: labelled, focus moves in and is trapped, Escape closes, focus returns to what opened it.
 * Use it only where interrupting is right (guarding against data loss, a picker that needs a decision).
 *
 * Typed text is guarded: once a text field, textarea or select inside was edited, clicking outside does nothing and
 * Escape asks before closing. `guard={false}` turns that off.
 */
export function Dialog({ title, onClose, children, actions, wide, role = 'dialog', initialFocus, guard = true }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  actions: ReactNode;
  wide?: boolean;
  role?: 'dialog' | 'alertdialog';
  /** CSS selector inside the dialog for the first focus; defaults to the first control. */
  initialFocus?: string;
  guard?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const from = useRef<HTMLElement | null>(null);
  const id = useId();
  const typed = useRef(false);
  const [asking, setAsking] = useState(false);
  const back = useRef<HTMLElement | null>(null);

  useEffect(() => {
    from.current = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    // Try each candidate until one takes focus (a control hidden at this width, e.g. display: none, refuses it).
    const candidates = [...(initialFocus ? box.current?.querySelectorAll<HTMLElement>(initialFocus) ?? [] : []), ...(box.current?.querySelectorAll<HTMLElement>('button, input, select, a[href]') ?? [])];
    for (const el of candidates) { el.focus(); if (document.activeElement === el) break; }
    return () => {
      document.body.style.overflow = '';
      const el = from.current;
      if (el && document.contains(el)) el.focus();
    };
    // Focus is set once, on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back to the field once the question is gone, before the next key press.
  useLayoutEffect(() => { if (!asking) back.current?.focus(); }, [asking]);

  // Events from portals inside (a picker, a viewer) bubble here through React; only this box's own fields count.
  const note = (e: React.SyntheticEvent) => {
    const t = e.target as HTMLElement;
    if (box.current?.contains(t) && t.matches('textarea, select, input:not([type="search"], [type="checkbox"], [type="radio"], [type="file"])')) typed.current = true;
  };
  const keep = () => setAsking(false);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (asking) keep();
      else if (guard && typed.current) { back.current = document.activeElement as HTMLElement; setAsking(true); }
      else onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const f = Array.from(box.current?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])') ?? []);
    if (!f.length) return;
    const a = document.activeElement;
    if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };

  return (
    <div className="dlg__scrim" onPointerDown={(e) => {
      if (e.target !== e.currentTarget) return;
      // preventDefault keeps focus inside, so Escape still reaches the dialog.
      if (guard && typed.current) e.preventDefault(); else onClose();
    }}>
      <div className={`dlg ${wide ? 'dlg--wide' : ''}`} role={role} aria-modal="true" aria-labelledby={id} ref={box} onKeyDown={key} onInput={note} onChange={note}>
        <h2 id={id} className="dlg__title">{title}</h2>
        <div className="dlg__body">{children}</div>
        {asking ? (
          <div className="dlg__actions" role="group" aria-labelledby={`${id}-q`}>
            <p className="dlg__ask" id={`${id}-q`} role="alert">Discard what you typed?</p>
            <button type="button" className="btn btn--ghost" autoFocus onClick={keep}>Keep editing</button>
            <button type="button" className="btn btn--danger" onClick={onClose}>Discard</button>
          </div>
        ) : <div className="dlg__actions">{actions}</div>}
      </div>
    </div>
  );
}
