import { createRoute, lazyRouteComponent } from '@tanstack/react-router';
import type { AnyRoute } from '@tanstack/react-router';

/** /coverage: a layout route (list column + Outlet) with an index, a "new" and an item route. */
export function coverageRoutes(parent: AnyRoute): AnyRoute[] {
  const layout = createRoute({ getParentRoute: () => parent, path: '/coverage', component: lazyRouteComponent(() => import('./StoriesList'), 'StoriesLayout') });
  return [layout.addChildren([
    createRoute({ getParentRoute: () => layout, path: '/', component: lazyRouteComponent(() => import('./StoriesList'), 'StoriesIndex') }),
    createRoute({ getParentRoute: () => layout, path: 'new', component: lazyRouteComponent(() => import('./StoryEditor'), 'StoryNew') }),
    createRoute({ getParentRoute: () => layout, path: '$id', component: lazyRouteComponent(() => import('./StoryEditor'), 'StoryEdit') }),
  ])];
}
