import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

export interface Toast { message: ReactNode; /** An action on the toast (Undo). It runs once and closes the toast. */ action?: { label: string; run: () => void }; /** ms before it goes away; default 6000. */ ms?: number }
interface Item extends Toast { id: number }

const Ctx = createContext<((t: Toast) => void) | null>(null);

/** Short messages at the foot of the screen ("Saved", "Merged into…") with an optional Undo. One at a time: a new one replaces the last. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<Item | null>(null);
  const seq = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const close = useCallback(() => { window.clearTimeout(timer.current); setItem(null); }, []);
  const show = useCallback((t: Toast) => {
    window.clearTimeout(timer.current);
    const id = ++seq.current;
    setItem({ ...t, id });
    timer.current = window.setTimeout(() => setItem((cur) => (cur?.id === id ? null : cur)), t.ms ?? 6000);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {item && (
          <div className="toast" key={item.id}>
            <span className="toast__msg">{item.message}</span>
            {item.action && <button type="button" className="btn btn--ghost btn--sm" onClick={() => { const a = item.action!; close(); a.run(); }}>{item.action.label}</button>}
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): (t: Toast) => void {
  const v = useContext(Ctx);
  if (!v) throw new Error('useToast outside the ToastProvider');
  return v;
}
