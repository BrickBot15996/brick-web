import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { Icon, Tag } from '@brickbot/ui';
import type { UserStatus } from './data/types';

const STATUS: Record<UserStatus, string> = { active: 'Active', invited: 'Invited', deactivated: 'Deactivated' };
export const statusLabel = (s: UserStatus) => STATUS[s];

/** A status as a small lamp plus a word, so colour is never the only signal. */
export function StatusBadge({ status }: { status: UserStatus }) {
  return <span className="adm-status" data-status={status}><span className={`led${status === 'invited' ? ' led--dirty' : status === 'deactivated' ? ' led--idle' : ''}`} aria-hidden="true" />{STATUS[status]}</span>;
}

/** Plain names for the permissions, in the words members read. A new one falls back to its catalog text. */
const PERMS: Record<string, { name: string; about: string }> = {
  'cms.website': { name: 'Website content', about: 'Edit the website: posts, seasons, gallery, projects, sponsors and settings.' },
  'cms.links': { name: 'Linktree and short links', about: 'Edit the links page and the brickbot.ro short links.' },
  'cms.donate': { name: 'Donation site', about: 'Edit what people can donate for, and hide donor names.' },
  admin: { name: 'Admin', about: 'Invite members, change permissions and read the activity log. It does not allow editing content.' },
  stock: { name: 'Stock', about: 'See and change the parts inventory.' },
};
export const permName = (id: string, fallback = id) => PERMS[id]?.name ?? fallback;
export const permAbout = (id: string, fallback = '') => PERMS[id]?.about ?? fallback;

export function PermTags({ ids }: { ids: readonly string[] }) {
  if (!ids.length) return <span className="adm-none">None</span>;
  return <span className="adm-tags">{ids.map((p) => <Tag key={p}>{permName(p)}</Tag>)}</span>;
}

/** The reminder that Admin is not an editing right. */
export function AdminNote({ children }: { children?: ReactNode }) {
  return (
    <p className="callout adm-note">
      <Icon name="info" />
      <span>{children ?? <><b>Admin</b> lets someone manage members, but not edit content. For that, also give them <b>Website content</b>, <b>Linktree and short links</b> or <b>Donation site</b>.</>}</span>
    </p>
  );
}

/**
 * A panel that slides in from the right (full width on a phone). Modal: focus moves in and is trapped, Escape closes,
 * focus returns to what opened it.
 */
export function SidePanel({ title, onClose, children, footer, keep }: {
  title: string; onClose: () => void; children: ReactNode; footer: ReactNode;
  /** Something typed would be lost: a click outside does nothing. */
  keep?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const from = useRef<HTMLElement | null>(null);
  const id = useId();
  useEffect(() => {
    from.current = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    (box.current?.querySelector<HTMLElement>('input, select') ?? box.current?.querySelector<HTMLElement>('button'))?.focus();
    return () => {
      document.body.style.overflow = '';
      const el = from.current;
      if (el && document.contains(el)) el.focus();
    };
  }, []);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return; }
    if (e.key !== 'Tab') return;
    const f = Array.from(box.current?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)') ?? []);
    if (!f.length) return;
    const a = document.activeElement;
    if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };
  return (
    <div className="sidep__scrim" onPointerDown={(e) => { if (e.target === e.currentTarget && !keep) onClose(); }}>
      <div className="sidep" role="dialog" aria-modal="true" aria-labelledby={id} ref={box} onKeyDown={key}>
        <div className="sidep__head">
          <h2 id={id} className="sidep__title">{title}</h2>
          <button type="button" className="iconbtn iconbtn--sm" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </div>
        <div className="sidep__body">{children}</div>
        <div className="sidep__foot">{footer}</div>
      </div>
    </div>
  );
}
