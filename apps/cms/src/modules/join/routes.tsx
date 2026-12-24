import { createRoute, lazyRouteComponent } from '@tanstack/react-router';
import type { AnyRoute } from '@tanstack/react-router';

/** /join: one single-record page. Its screen and data live with Story & team. */
export function joinRoutes(parent: AnyRoute): AnyRoute[] {
  return [createRoute({ getParentRoute: () => parent, path: '/join', component: lazyRouteComponent(() => import('../team/JoinTab'), 'JoinTab') })];
}
