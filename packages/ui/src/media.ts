import { useSyncExternalStore } from 'react';

/** Subscribes to a CSS media query. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Desktop layout: the sidebar. Below this, the top bar and the menu sheet. */
export const WIDE = '(min-width: 900px)';
