import { useEffect, useRef, useState } from 'react';
import { useRouter, useRouterState } from '@tanstack/react-router';

/** Writes values into the address without a history entry ('' removes one). */
export function writeParams(values: Record<string, string>) {
  const q = new URLSearchParams(location.search);
  for (const [k, v] of Object.entries(values)) if (v) q.set(k, v); else q.delete(k);
  const next = q.toString() ? `?${q}` : '';
  if (next !== location.search) history.replaceState(history.state, '', `${location.pathname}${next}${location.hash}`);
}

/**
 * A list's search and filters, kept in the address: they survive a reload, Back and opening a row, and a link that names
 * one (the palette's ?q=) is followed. `base` is the list's own path: on the way to another page the address changes
 * while this list is still on screen, and nothing may be written there. A value `valid` refuses reads as the default.
 */
export function useUrlState<T extends Record<string, string>>(base: string, defaults: T, valid?: (key: keyof T, value: string) => boolean): [T, (patch: Partial<T>) => void] {
  const router = useRouter();
  const { pathname, search } = useRouterState({ select: (s) => ({ pathname: s.location.pathname, search: s.location.searchStr }) });
  const read = () => {
    const q = new URLSearchParams(location.search);
    return Object.fromEntries(Object.keys(defaults).map((k) => { const v = q.get(k); return [k, v !== null && (valid?.(k, v) ?? true) ? v : null]; })) as Record<keyof T, string | null>;
  };
  const [value, setValue] = useState<T>(() => { const url = read(); return Object.fromEntries(Object.entries(defaults).map(([k, d]) => [k, url[k] ?? d])) as T; });
  // What this list last put there: only a value someone else wrote is adopted.
  const mine = useRef(read());
  useEffect(() => {
    if (pathname !== base && !pathname.startsWith(`${base}/`)) return;
    const url = read();
    const theirs = Object.entries(url).filter(([k, v]) => v !== null && v !== mine.current[k] && v !== value[k]);
    if (theirs.length) { mine.current = url; setValue((v) => ({ ...v, ...Object.fromEntries(theirs) })); return; }
    const q = new URLSearchParams(location.search);
    for (const k of Object.keys(defaults)) if (value[k] === defaults[k]) q.delete(k); else q.set(k, value[k]);
    mine.current = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, v === defaults[k] ? null : v])) as Record<keyof T, string | null>;
    const next = q.toString() ? `?${q}` : '';
    // Only the query changes, so an open editor with unsaved changes has nothing to guard.
    if (next !== location.search) router.history.replace(`${router.history.location.pathname}${next}${location.hash}`, history.state, { ignoreBlocker: true });
  }, [value, pathname, search]); // eslint-disable-line react-hooks/exhaustive-deps
  return [value, (patch) => setValue((v) => ({ ...v, ...patch }))];
}
