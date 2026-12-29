import { useEffect } from 'react';
import { createBrowserHistory, createRootRoute, createRoute, createRouter, Outlet } from '@tanstack/react-router';
import { historyUnder } from '@brickbot/supabase/demo';
import { useSession } from './lib/data/hooks';
import { stock } from './lib/data';
import { hasStock } from './lib/modules';
import { Shell } from './components/Shell';
import { Boot } from './routes/boot';
import { NotFound } from './routes/pages';
import { History } from './routes/history';
import { Shipments } from './routes/shipments';
import { Types } from './routes/types';
import { Parts, validatePartsSearch } from './routes/parts';

const AUTH_URL = import.meta.env.VITE_AUTH_URL;

function Root() {
  const session = useSession();
  const none = session.isSuccess && !session.data;

  // No session: auth.brickbot.ro sends the member back here after sign-in (CLAUDE.md §2).
  useEffect(() => {
    if (none) location.replace(`${AUTH_URL}?redirect=${encodeURIComponent(location.href)}`);
  }, [none]);

  if (session.isError) {
    return (
      <Boot>
        <span>Couldn’t check your sign-in. </span>
        <button type="button" className="link" onClick={() => void session.refetch()}>Try again</button>
      </Boot>
    );
  }
  if (!session.data) return <Boot>{none ? 'Taking you to sign in…' : 'Loading…'}</Boot>;
  if (!hasStock(session.data.permissions)) {
    return (
      <Boot>
        <p>You don’t have access to Stock. Ask a team admin.</p>
        <p className="boot__acts">
          <a className="link" href={`${AUTH_URL}/apps`}>Back to your apps</a>
          <button type="button" className="link" onClick={() => void stock.signOut()}>Sign out</button>
        </p>
      </Boot>
    );
  }
  return <Shell session={session.data}><Outlet /></Shell>;
}

const root = createRootRoute({ component: Root, notFoundComponent: NotFound });

// Parts is a pathless layout for "/" and "/part/$id", so opening a part never remounts the list (and keeps its scroll and search).
const parts = createRoute({ getParentRoute: () => root, id: 'parts', component: Parts, validateSearch: validatePartsSearch });
const partsIndex = createRoute({ getParentRoute: () => parts, path: '/' });
const part = createRoute({ getParentRoute: () => parts, path: 'part/$id' });
const shipments = createRoute({ getParentRoute: () => root, path: '/shipments', component: Shipments });
const types = createRoute({ getParentRoute: () => root, path: '/types', component: Types });
const historyRoute = createRoute({ getParentRoute: () => root, path: '/history', component: History });

// In the public demo the app lives under its own folder of apps.brickbot.ro; everywhere else this is the router's own history.
const history = import.meta.env.VITE_DEMO === 'true' ? createBrowserHistory(historyUnder(import.meta.env.BASE_URL)) : undefined;

export const router = createRouter({
  history,
  routeTree: root.addChildren([parts.addChildren([partsIndex, part]), shipments, types, historyRoute]),
  defaultPreload: 'intent',
  scrollRestoration: false,
});

declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}
