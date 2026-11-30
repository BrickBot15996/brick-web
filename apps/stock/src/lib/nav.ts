import { useRouter } from '@tanstack/react-router';
import type { MouseEvent } from 'react';

/** Client-side navigation for links built from data (hrefs are plain paths, not typed routes). */
export function useGo() {
  const router = useRouter();
  return (href: string) => router.history.push(href);
}

/** onClick for an <a href>: lets modified clicks (new tab, etc.) through, otherwise navigates in-app. */
export function useLinkClick(onBefore?: () => void) {
  const go = useGo();
  return (e: MouseEvent<HTMLAnchorElement>) => {
    const a = e.currentTarget;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
    e.preventDefault();
    onBefore?.();
    go(a.getAttribute('href') ?? '/');
  };
}

/** Open a part (the sheet on phones, the panel on desktop) keeping the list's search and filters; `null` goes back to the list. */
export function usePartNav() {
  const router = useRouter();
  return (id: number | null, opts?: { replace?: boolean }) => {
    const search = (prev: Record<string, unknown>) => prev;
    if (id == null) void router.navigate({ to: '/', search, replace: opts?.replace } as never);
    else void router.navigate({ to: '/part/$id', params: { id: String(id) }, search, replace: opts?.replace } as never);
  };
}
