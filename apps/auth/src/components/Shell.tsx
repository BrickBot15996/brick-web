import { useRouterState } from '@tanstack/react-router';
import type { CSSProperties, ReactNode } from 'react';
import { cdn } from '../lib/cdn';
import { DEMO_ACCOUNT } from '@brickbot/supabase/demo';
import { auth } from '../lib/auth';

const DEMO = import.meta.env.VITE_DEMO === 'true';
const WEBSITE = import.meta.env.VITE_WEBSITE_URL;
const brand = { '--logomark': `url(${cdn('brand/logo.svg')})`, '--wordmark': `url(${cdn('brand/wordmark.svg')})` } as CSSProperties;

/** The mark and wordmark on the left, the current step on the right; stacked on phones. */
export function Shell({ children }: { children: ReactNode }) {
  // The invite-only note is for people without an account; the signed-in launcher doesn't need it.
  const signedIn = /^\/(apps|connect)/.test(useRouterState({ select: (s) => s.location.pathname }));
  return (
    <div className="page" style={brand}>
      <aside className="side">
        <a className="brand" href={WEBSITE} aria-label="BrickBot website">
          <span className="mark" aria-hidden="true" />
          <span className="word" aria-hidden="true" />
        </a>
      </aside>
      <main className="desk">
        <div className="desk__main">{children}</div>
        <div className="desk__foot">
          {!signedIn && !DEMO && <p>No account? Accounts are invite-only. Ask a team admin.</p>}
          {DEMO && !signedIn && (
            <p className="preview-note">
              <b>Public demo, sample data only.</b> Email <b>{DEMO_ACCOUNT.email}</b>, password <b>{DEMO_ACCOUNT.password}</b>. No email is
              sent: the 6-digit code is always <b>{DEMO_ACCOUNT.code}</b>. <a href="/">About this demo</a>
            </p>
          )}
          {auth.preview && !DEMO && (
            <p className="preview-note">
              <b>Preview, no real accounts.</b> Password “wrong” fails, an email with “limit” is rate-limited, code 000000 is wrong and
              111111 expired. Links: <a href="/reset?token=demo">reset</a>, <a href="/invite?token=demo">invite</a>,{' '}
              <a href="/invite?token=expired">expired invite</a>.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
