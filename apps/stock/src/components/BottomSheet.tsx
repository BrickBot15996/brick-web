import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useToastHost } from '../lib/toast';

/**
 * The part sheet on phones and tablets: a Board rising from the foot over a scrim, with a drag handle. Escape, the scrim or a
 * downward drag closes it; focus is trapped inside and returns to the row. Closing is a navigation, so unsaved counts
 * are asked about by the draft's blocker (lib/useCountDraft).
 * The route is `/part/$id`, so the Back button closes it too.
 */
export function BottomSheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const toastHost = useToastHost();
  const box = useRef<HTMLElement>(null);
  const from = useRef<HTMLElement | null>(null);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);

  useEffect(() => {
    from.current = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    box.current?.focus();
    return () => {
      document.body.style.overflow = '';
      const el = from.current;
      if (el && document.contains(el)) el.focus({ preventScroll: true });
    };
  }, []);

  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
    if (e.key !== 'Tab') return;
    const f = Array.from(box.current?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])') ?? []);
    if (!f.length) return;
    const a = document.activeElement;
    if ((e.shiftKey && (a === f[0] || a === box.current)) ) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };

  return (
    <div className="psheet__scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section ref={box} tabIndex={-1} className="psheet" role="dialog" aria-modal="true" aria-label={label} onKeyDown={key}
        style={drag ? { transform: `translateY(${drag}px)`, transition: 'none' } : undefined}>
        <div className="psheet__grab" aria-hidden="true"
          onPointerDown={(e) => { start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (start.current != null) setDrag(Math.max(0, e.clientY - start.current)); }}
          onPointerUp={() => { const d = drag; start.current = null; setDrag(0); if (d > 90) onClose(); }}
          onPointerCancel={() => { start.current = null; setDrag(0); }}>
          <span />
        </div>
        <div className="psheet__body">{children}</div>
        <div ref={toastHost} />
      </section>
    </div>
  );
}
