import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import { Dialog } from '@brickbot/ui';

/**
 * The one confirm pattern: a destructive or far-reaching step in an alertdialog. Focus starts on the safe choice (the
 * ghost "Keep …" button); the step itself is on the right, in alarm unless `tone="primary"`. `body` says what happens. The caller owns the busy
 * and error state. `portal` draws it on <body>, for a screen whose root is a <form>.
 */
export function ConfirmDialog({ title, keep, confirm, busyLabel, busy, error, errorLead = 'Couldn’t do that.', portal, tone = 'danger', onCancel, onConfirm, children }: {
  title: string;
  /** The safe choice's label: "Keep file", "Keep active". */
  keep: string;
  /** The step's label: "Delete file". */
  confirm: string;
  /** Shown beside the spinner while it runs: "Deleting". */
  busyLabel: string;
  busy?: boolean;
  error?: string | null;
  errorLead?: string;
  portal?: boolean;
  /** "primary" for a step that destroys nothing. */
  tone?: 'danger' | 'primary';
  onCancel: () => void;
  onConfirm: () => void;
  children: ReactNode;
}) {
  const dialog = (
    <Dialog role="alertdialog" title={title} onClose={() => { if (!busy) onCancel(); }} initialFocus="[data-keep]"
      actions={
        <>
          <button type="button" className="btn btn--ghost" data-keep disabled={busy} onClick={onCancel}>{keep}</button>
          <button type="button" className={`btn btn--${tone}`} disabled={busy} onClick={onConfirm}>
            {busy ? <><span className="spin" aria-hidden="true" />{busyLabel}</> : confirm}
          </button>
        </>
      }>
      {children}
      {error && <p className="field__error" role="alert">{errorLead} {error}</p>}
    </Dialog>
  );
  return portal ? createPortal(dialog, document.body) : dialog;
}
