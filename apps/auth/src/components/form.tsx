import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { FieldShell, describe } from '@brickbot/ui';
import { Arrow, Eye } from './icons';

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; error?: string };

export function TextField({ label, hint, error, ...input }: FieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <input id={id} className="input" aria-invalid={error ? true : undefined} aria-describedby={describe(id, hint, error)} {...input} />
    </FieldShell>
  );
}

export function PasswordField({ label, hint, error, ...input }: FieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className="pw">
        <input id={id} className="input" type={shown ? 'text' : 'password'} aria-invalid={error ? true : undefined} aria-describedby={describe(id, hint, error)}
          autoCapitalize="off" autoCorrect="off" spellCheck={false} {...input} />
        <button type="button" className="pw__toggle" aria-label="Show password" aria-pressed={shown} onClick={() => setShown((s) => !s)}>
          <Eye off={shown} />
        </button>
      </div>
    </FieldShell>
  );
}

/** A value to copy: read-only, so it can still be selected by hand when the browser refuses the clipboard. */
export function CopyField({ label, value }: { label: string; value: string }) {
  const [said, setSaid] = useState('');
  async function copy() {
    try { await navigator.clipboard.writeText(value); setSaid('Copied'); } catch { setSaid('Couldn’t copy. Select it instead.'); }
    setTimeout(() => setSaid(''), 2500);
  }
  return (
    <div className="copy">
      <input className="input" readOnly value={value} aria-label={label} onFocus={(e) => e.target.select()} />
      <button type="button" className="btn btn--ghost" onClick={copy}>Copy</button>
      <span className="fine" role="status">{said}</span>
    </div>
  );
}

export function Submit({ busy, busyLabel, children }: { busy: boolean; busyLabel: string; children: ReactNode }) {
  return (
    <button type="submit" className="btn btn--primary" aria-busy={busy} aria-disabled={busy || undefined}>
      {busy ? <><span className="spin" aria-hidden="true" />{busyLabel}</> : <>{children}<Arrow /></>}
    </button>
  );
}

/** Problems that aren't about one field. role="alert" so they're read out as soon as they appear. */
export function Notice({ tone = 'error', children }: { tone?: 'error' | 'ok'; children: ReactNode }) {
  return <div className={tone === 'ok' ? 'notice notice--ok' : 'notice'} role={tone === 'ok' ? 'status' : 'alert'}>{children}</div>;
}

export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header>
      <h1 className="title">{title}</h1>
      {children && <p className="sub">{children}</p>}
    </header>
  );
}
