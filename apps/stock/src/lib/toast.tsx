import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@brickbot/ui';

export interface Toast { message: ReactNode; /** An action on the toast (Undo). It runs once and closes the toast. */ action?: { label: string; run: () => void }; /** ms before it goes away; default 6000, 15000 with an action. */ ms?: number }
interface Item extends Toast { id: number }

interface Api { show: (t: Toast | null) => void; setHost: (el: HTMLElement | null) => void }
const Ctx = createContext<Api | null>(null);

/** Short messages (top of the screen on phones, foot on desktop) ("Saved", "Merged into…") with an optional Undo. One at a time: a new one replaces the last. The countdown waits while the pointer or focus is on it. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<Item | null>(null);
  const seq = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const stop = useCallback(() => window.clearTimeout(timer.current), []);
  const close = useCallback(() => { stop(); setItem(null); }, [stop]);
  const start = useCallback((t: Toast) => {
    stop();
    timer.current = window.setTimeout(() => setItem(null), t.ms ?? (t.action ? 15_000 : 6000));
  }, [stop]);
  const show = useCallback((t: Toast | null) => { if (!t) return close(); setItem({ ...t, id: ++seq.current }); start(t); }, [start, close]);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const api = useMemo(() => ({ show, setHost }), [show]);
  // Closing from inside an open sheet would drop focus on the body, outside the sheet's trap.
  const dismiss = (from: HTMLElement) => { from.closest<HTMLElement>('[role=dialog]')?.focus(); close(); };
  useEffect(() => stop, [stop]);
  const region = (
      <div className="toasts" role="status" aria-live="polite">
        {item && (
          <div className="toast" key={item.id}
            onPointerEnter={stop} onPointerLeave={(e) => { if (!e.currentTarget.contains(document.activeElement)) start(item); }}
            onFocus={stop} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) start(item); }}>
            <span className="toast__msg">{item.message}</span>
            {item.action && <button type="button" className="btn btn--ghost btn--sm" onClick={(e) => { const a = item.action!; dismiss(e.currentTarget); a.run(); }}>{item.action.label}</button>}
            <button type="button" className="iconbtn" aria-label="Close message" onClick={(e) => dismiss(e.currentTarget)}><Icon name="close" /></button>
          </div>
        )}
      </div>
  );
  return (
    <Ctx.Provider value={api}>
      {children}
      {host ? createPortal(region, host) : region}
    </Ctx.Provider>
  );
}

function useApi(): Api {
  const v = useContext(Ctx);
  if (!v) throw new Error('useToast outside the ToastProvider');
  return v;
}
/** Shows a message; `null` closes the current one. */
export const useToast = () => useApi().show;
/** The ref for a modal's slot: toasts render inside it while it is open, so keyboard and screen readers can reach Undo. */
export const useToastHost = () => useApi().setHost;
