import type { Route, RouteHandler } from '../router';

export interface PendingRouteSpec {
  id: string;
  method: Route['method'];
  path: string;
  rateLimit?: { bucket: string };
}

// Placeholder route table for a module that is not on main yet. When the
// module lands, replace pendingRoutes with thin handlers for the same paths.
// Every pending route still has a rate limit bucket.
export function pendingRoutes(
  moduleName: string,
  routes: ReadonlyArray<PendingRouteSpec>,
): Route[] {
  const notWired: RouteHandler = async () => ({
    status: 501,
    body: { error: 'not_implemented', message: `The ${moduleName} module is not wired yet.` },
  });
  return routes.map((route) => ({
    ...route,
    rateLimit: route.rateLimit ?? { bucket: route.method === 'GET' ? 'read' : 'write' },
    handler: notWired,
  }));
}
