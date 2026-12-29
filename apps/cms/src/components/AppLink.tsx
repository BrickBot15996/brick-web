import type { AnchorHTMLAttributes } from 'react';
import { useRouter } from '@tanstack/react-router';
import { useLinkClick } from '../lib/nav';

/** An in-app link for hrefs built from data. Modified clicks still open a new tab. */
export function AppLink({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { history } = useRouter();
  const click = useLinkClick(href);
  return <a href={history.createHref(href)} onClick={(e) => { onClick?.(e); click(e); }} {...rest} />;
}
