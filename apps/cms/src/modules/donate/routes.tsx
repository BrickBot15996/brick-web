import { createRoute, redirect, lazyRouteComponent } from '@tanstack/react-router';
import type { AnyRoute } from '@tanstack/react-router';
import { TabbedModule } from '../../components/edit';
import type { ModuleTab } from '../../components/edit';

const TABS: ModuleTab[] = [
  { href: '/donate/items', label: 'Items' },
  { href: '/donate/categories', label: 'Categories' },
  { href: '/donate/donations', label: 'Donations' },
];

/** /donate: a tab row over Items (list → edit), Categories and Donations. */
export function donateRoutes(parent: AnyRoute): AnyRoute[] {
  const donate = createRoute({ getParentRoute: () => parent, path: '/donate', component: () => <TabbedModule label="Donate sections" tabs={TABS} /> });
  const items = createRoute({ getParentRoute: () => donate, path: 'items', component: lazyRouteComponent(() => import('./ItemsList'), 'ItemsLayout') });
  return [donate.addChildren([
    createRoute({ getParentRoute: () => donate, path: '/', beforeLoad: () => { throw redirect({ to: '/donate/items' }); } }),
    items.addChildren([
      createRoute({ getParentRoute: () => items, path: '/', component: lazyRouteComponent(() => import('./ItemsList'), 'ItemsIndex') }),
      createRoute({ getParentRoute: () => items, path: 'new', component: lazyRouteComponent(() => import('./ItemEditor'), 'ItemNew') }),
      createRoute({ getParentRoute: () => items, path: '$id', component: lazyRouteComponent(() => import('./ItemEditor'), 'ItemEdit') }),
    ]),
    createRoute({ getParentRoute: () => donate, path: 'categories', component: lazyRouteComponent(() => import('./CategoriesTab'), 'CategoriesTab') }),
    createRoute({ getParentRoute: () => donate, path: 'donations', component: lazyRouteComponent(() => import('./DonationsTab'), 'DonationsTab') }),
  ])];
}
