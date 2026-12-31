import type { Route, RouteHandler } from '../router';

// Placeholder route table for a module that is not on main yet. When the
// module lands, replace pendingRoutes with thin handlers for the same paths.
export function pendingRoutes(
  moduleName: string,
  routes: ReadonlyArray<Pick<Route, 'id' | 'method' | 'path'>>,
): Route[] {
  const notWired: RouteHandler = async () => ({
    status: 501,
    body: { error: 'not_implemented', message: `The ${moduleName} module is not wired yet.` },
  });
  return routes.map((route) => ({ ...route, handler: notWired }));
}
