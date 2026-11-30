import type { CSSProperties, ReactNode } from 'react';
import { cdn } from '../lib/cdn';

/** Shown while the session loads, while redirecting to auth, and when the member has no access. */
export function Boot({ children }: { children?: ReactNode }) {
  return (
    <div className="boot" role="status" style={{ '--logomark': `url(${cdn('brand/logo.svg')})` } as CSSProperties}>
      <span className="mark boot__mark" aria-hidden="true" />
      <div className="boot__text">{children ?? 'Loading…'}</div>
    </div>
  );
}
