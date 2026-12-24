import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

type Entry = { id: string; title: string };

/**
 * Links to the Sections inside `body` (3 or more), the one being read highlighted. Read from the DOM, so sections that
 * appear late are listed. Buttons, not #links: a hash change would trip the unsaved-changes blocker.
 */
export function OnThisPage({ body }: { body: RefObject<HTMLDivElement | null> }) {
  const [list, setList] = useState<Entry[]>([]);
  const [current, setCurrent] = useState('');

  useEffect(() => {
    const root = body.current;
    if (!root) return;
    const read = () => {
      const next = [...root.querySelectorAll<HTMLElement>('.esec[data-title]')].map((e) => ({ id: e.id, title: e.dataset.title! }));
      setList((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(root, { childList: true, subtree: true, attributeFilter: ['data-title'] });
    return () => mo.disconnect();
  }, [body]);

  useEffect(() => {
    if (list.length < 3) return;
    const seen = new Set<string>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) seen.add(e.target.id); else seen.delete(e.target.id);
      const first = list.find((s) => seen.has(s.id));
      if (first) setCurrent(first.id);
    }, { rootMargin: '-72px 0px -60% 0px' });
    for (const s of list) { const el = document.getElementById(s.id); if (el) io.observe(el); }
    return () => io.disconnect();
  }, [list]);

  if (list.length < 3) return null;
  const go = (id: string) => {
    const el = document.getElementById(id);
    el?.querySelector<HTMLElement>('.esec__title')?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'start' });
    setCurrent(id);
  };
  return (
    <nav className="toc" aria-label="On this page">
      <p className="toc__t" aria-hidden="true">On this page</p>
      <ul>
        {list.map((s) => <li key={s.id}><button type="button" aria-current={(current || list[0].id) === s.id ? 'location' : undefined} onClick={() => go(s.id)}>{s.title}</button></li>)}
      </ul>
    </nav>
  );
}
