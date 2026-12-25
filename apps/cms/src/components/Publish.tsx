import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useActivity, usePublish, usePublishStatus } from '../lib/data/hooks';
import { cms } from '../lib/data';
import type { PublishTarget } from '../lib/data';
import { can, hasCms } from '../lib/modules';
import { useDirtyForms } from '../lib/dirty';
import { AppLink } from './AppLink';
import { elapsed, publishedWhen } from '../lib/format';
import { useShell } from '../lib/shell';
import { Icon } from '@brickbot/ui';

const TARGETS: { id: PublishTarget; label: string; site: string; needs: 'cms.website' | 'cms.links' | 'cms.donate' }[] = [
  { id: 'website', label: 'Website', site: 'brickbot.ro', needs: 'cms.website' },
  { id: 'links', label: 'Linktree', site: 'links.brickbot.ro', needs: 'cms.links' },
  { id: 'donate', label: 'Donation site', site: 'donate.brickbot.ro', needs: 'cms.donate' },
];

function useElapsed(startedAt: string | null, active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active, startedAt]);
  return startedAt ? Math.max(0, Math.round((now - new Date(startedAt).getTime()) / 1000)) : 0;
}

/** Closes a popover on outside press and Escape, and keeps focus sensible. Shared by the info note and the Publish popover. */
function useDismiss(open: boolean, close: () => void, wrap: React.RefObject<HTMLElement | null>, back: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { close(); back.current?.focus(); } };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open, close, wrap, back]);
}

/**
 * The quiet header state while the client can't publish yet (live, before the website reads from the CMS): no yellow
 * button, just the honest status and an info note. The jump palette's "Publish…" action opens the same note.
 */
function PublishOff() {
  const { publishOpen, setPublishOpen } = useShell();
  const wrap = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  const close = () => setPublishOpen(false);
  useDismiss(publishOpen, close, wrap, btn);
  return (
    <span className="pstat pstat--off" role="status" ref={wrap}>
      <span className="led led--idle" aria-hidden="true" />
      <b>Saved</b>
      <span className="pstat__when">· publishing not connected yet</span>
      <span className="pubinfo">
        <button ref={btn} type="button" className="pubinfo__btn" aria-expanded={publishOpen} aria-controls={id} aria-label="About publishing" onClick={() => setPublishOpen(!publishOpen)}>
          <svg viewBox="0 0 24 24" className="i" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5" /><path d="M12 11v5.5M12 7.5h.01" /></svg>
        </button>
        {publishOpen && (
          <div className="pop" id={id} role="group" aria-label="About publishing">
            <p className="pop__title">Publishing isn’t connected yet</p>
            <p className="pop__note">Everything you save is stored safely in the team’s database. It goes live on the website once the website reads from the CMS. Until then there is nothing to publish, and this button stays away.</p>
          </div>
        )}
      </span>
    </span>
  );
}

/** "Live · published yesterday 18:42", "Publishing 0:12" or "Publish failed · Try again". */
export function PublishStatus() {
  return cms.canPublish ? <PublishState /> : <PublishOff />;
}

function PublishState() {
  const { session, setPublishOpen } = useShell();
  const status = usePublishStatus();
  const publish = usePublish();
  const s = status.data;
  const sec = useElapsed(s?.startedAt ?? null, s?.state === 'building');
  if (!s) return <span className="pstat pstat--idle" aria-hidden="true" />;

  if (s.state === 'building') {
    return (
      <span className="pstat" role="status">
        <span className="led led--busy" aria-hidden="true" />
        <b>Publishing</b>
        <span className="tnum" aria-hidden="true">{elapsed(sec)}</span>
        <span className="sr-only">Publishing, usually 1 to 2 minutes</span>
      </span>
    );
  }
  if (s.state === 'failed') {
    return (
      <span className="pstat pstat--failed" role="status">
        <Icon name="alert" />
        <b>Publish failed</b>
        {hasCms(session.permissions) && (
          <button type="button" className="link" onClick={() => publish.mutate(s.targets)}>Try again</button>
        )}
      </span>
    );
  }
  const waiting = s.waiting.website + s.waiting.links + s.waiting.donate;
  const Tag = hasCms(session.permissions) ? 'button' : 'span';
  const open = Tag === 'button' ? { type: 'button' as const, onClick: () => setPublishOpen(true) } : {};
  return (
    <span role="status">
      {waiting > 0 ? (
        <Tag {...open} className="pstat">
          <span className="led led--dirty" aria-hidden="true" />
          <b className="tnum">{waiting} {waiting === 1 ? 'change' : 'changes'} waiting</b>
          <span className="pstat__when">· {s.lastPublishedAt ? `live since ${publishedWhen(s.lastPublishedAt)}` : 'never published'}</span>
        </Tag>
      ) : (
        <Tag {...open} className="pstat pstat--live">
          <span className="led" aria-hidden="true" />
          <b>Live</b>
          <span className="pstat__when">· {s.lastPublishedAt ? `published ${publishedWhen(s.lastPublishedAt)}` : 'never published'}</span>
        </Tag>
      )}
    </span>
  );
}

/** The sites a logged change can touch, by the name it was logged under. Only used to list edits; the counts come from the server. */
const touches = (module: string): PublishTarget[] => {
  if (module === 'Linktree') return ['links'];
  if (module === 'Donate') return ['donate'];
  if (module === 'Site settings') return ['website', 'links'];
  if (['Media', 'Media library', 'Users', 'Permissions', 'Publish', 'Audit log'].includes(module)) return [];
  return ['website'];
};

/** The Publish button and its popover (not a modal): pick what goes live, then go. Absent while publishing isn't available. */
export function PublishControl() {
  return cms.canPublish ? <PublishPopover /> : null;
}

function PublishPopover() {
  const { session, publishOpen, setPublishOpen } = useShell();
  const status = usePublishStatus();
  const publish = usePublish();
  const available = TARGETS.filter((t) => can(session.permissions, t.needs));
  // null until the member ticks a box: then only the sites with something waiting, or all of them if none has.
  const [chosen, setChosen] = useState<PublishTarget[] | null>(null);
  const defaults = (w: Record<PublishTarget, number> | undefined) => {
    const changed = available.filter((t) => (w?.[t.id] ?? 0) > 0);
    return (changed.length ? changed : available).map((t) => t.id);
  };
  const picked = chosen ?? defaults(status.data?.waiting);
  const dirty = useDirtyForms();
  const activity = useActivity();
  const [saving, setSaving] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLInputElement>(null);
  const id = useId();
  const busy = status.data?.state === 'building' || publish.isPending;

  useEffect(() => { if (publishOpen) first.current?.focus(); else setChosen(null); }, [publishOpen]);
  const close = useCallback(() => setPublishOpen(false), [setPublishOpen]);
  useDismiss(publishOpen, close, wrap, btn);

  if (available.length === 0) return null;
  const waiting = status.data?.waiting;
  const count = (t: PublishTarget) => { const n = waiting?.[t] ?? 0; return n === 0 ? 'up to date' : `${n} ${n === 1 ? 'change' : 'changes'} waiting`; };

  // The popover stays open until the request has been accepted, so a failure is read where it happened.
  // Saving may move focus (and, for a new record, the address), which closes the popover: a refusal reopens it.
  const go = (targets: PublishTarget[]) => publish.mutate(targets, { onSuccess: () => setPublishOpen(false), onError: () => setPublishOpen(true) });
  const saveAndGo = async () => {
    setSaving(true);
    const saved = await Promise.all(dirty.map((f) => f.save().catch(() => false)));
    setSaving(false);
    // Not saved: get out of the way so the editor's own error shows.
    if (!saved.every(Boolean)) return setPublishOpen(false);
    go(chosen ?? defaults((await status.refetch()).data?.waiting));
  };
  const since = status.data?.lastPublishedAt ?? '';
  const edits = (activity.data ?? []).filter((a) => (!since || Date.parse(a.at) > Date.parse(since)) && touches(a.module).some((t) => available.some((x) => x.id === t)));
  const sending = publish.isPending || saving;
  const error = publish.isError ? (publish.error instanceof Error && publish.error.message ? publish.error.message : 'Try again.') : null;

  return (
    <div className="pubctl" ref={wrap} onBlur={(e) => { if (publishOpen && e.relatedTarget && !wrap.current?.contains(e.relatedTarget as Node)) setPublishOpen(false); }}>
      <button ref={btn} type="button" className="btn btn--primary" aria-expanded={publishOpen} aria-controls={id} disabled={busy} onClick={() => { publish.reset(); setPublishOpen(!publishOpen); }}>
        <Icon name="bolt" />
        Publish
      </button>
      {publishOpen && (
        // tabIndex -1: pressing the label text (not the box) would otherwise move focus up to <main>, which is outside this
        // wrapper, and the onBlur above would close the popover before the click toggles anything.
        <div className="pop" id={id} role="group" aria-label="Publish" tabIndex={-1}>
          <p className="pop__title">What goes live</p>
          {available.map((t, i) => (
            <label key={t.id} className="pop__opt">
              <input
                ref={i === 0 ? first : undefined}
                type="checkbox"
                checked={picked.includes(t.id)}
                onChange={(e) => setChosen(e.target.checked ? [...picked, t.id] : picked.filter((x) => x !== t.id))}
              />
              <span className="pop__txt"><b>{t.label}</b> <span className="pop__site">{t.site}</span></span>
              <span className="pop__count tnum">{count(t.id)}</span>
            </label>
          ))}
          {edits.length > 0 && (
            <details className="pop__more">
              <summary>See what’s waiting<Icon name="down" /></summary>
              <p className="pop__note">Latest edits since {since ? `the last publish, ${publishedWhen(since)}` : 'the start'}.</p>
              <ul>
                {edits.map((a) => (
                  <li key={a.id}>
                    <AppLink href={a.href} className="pop__edit" onClick={close}>
                      {a.action} <b>{a.targetLabel}</b>
                      <small>{a.actorEmail === session.email ? 'You' : a.actorEmail}{a.viaAi && ` via ${a.viaAi}`} · {publishedWhen(a.at)}</small>
                    </AppLink>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {dirty.length > 0 && (
            <p className="pop__warn"><Icon name="alert" /><span>You have unsaved changes in {dirty.map((d) => d.title).join(', ')}. They won’t go live until you save them.</span></p>
          )}
          <p className="pop__note">Saved changes go live in about 1–2 minutes.</p>
          {error && <p className="pop__err" role="alert"><Icon name="alert" /><span>Couldn’t publish. {error}</span></p>}
          <button type="button" className="btn btn--primary pop__go" disabled={sending || (!dirty.length && !picked.length)} onClick={() => (dirty.length ? void saveAndGo() : go(picked))}>
            {sending ? <><span className="spin" aria-hidden="true" />{saving ? 'Saving' : 'Publishing'}</> : dirty.length ? 'Save and publish' : error ? 'Try again' : 'Publish now'}
          </button>
          {dirty.length > 0 && <button type="button" className="btn btn--ghost pop__alt" disabled={sending || !picked.length} onClick={() => go(picked)}>Publish without them</button>}
        </div>
      )}
    </div>
  );
}
