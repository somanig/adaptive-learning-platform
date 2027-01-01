import type { GuardedIdentity, IdentityRole } from '../identity';
import type { WorkerDeps } from './deps';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RouteContext {
  request: Request;
  url: URL;
  params: Readonly<Record<string, string>>;
  deps: WorkerDeps;
  identity: GuardedIdentity | null;
}

export interface RouteResult {
  status?: number;
  body: unknown;
  headers?: Readonly<Record<string, string>>;
}

export type RouteHandler = (context: RouteContext) => Promise<RouteResult>;

export interface Route {
  id: string;
  method: HttpMethod;
  path: string;
  auth?: { roles: readonly IdentityRole[] };
  // Required so a route cannot ship without a listed limit.
  rateLimit: { bucket: string };
  handler: RouteHandler;
}

export type RouteMatch =
  | { kind: 'matched'; route: Route; params: Record<string, string> }
  | { kind: 'method_not_allowed'; route: Route; allowed: HttpMethod[] }
  | { kind: 'not_found' };

function pathSegments(pathname: string): string[] {
  const trimmed = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  return trimmed.split('/').filter((segment) => segment.length > 0);
}

function safeDecode(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function matchPattern(pattern: string, pathname: string): Record<string, string> | null {
  const expectedSegments = pathSegments(pattern);
  const pathParts = pathSegments(pathname);
  const params: Record<string, string> = {};
  for (let index = 0; index < expectedSegments.length; index += 1) {
    const expected = expectedSegments[index] as string;
    if (expected === '*') {
      if (pathParts.length < index) return null;
      const rest: string[] = [];
      for (const part of pathParts.slice(index)) {
        const decoded = safeDecode(part);
        if (decoded === null) return null;
        rest.push(decoded);
      }
      params.wildcard = rest.join('/');
      return params;
    }
    const raw = pathParts[index];
    if (raw === undefined) return null;
    const actual = safeDecode(raw);
    if (actual === null) return null;
    if (expected.startsWith(':')) {
      if (actual.length === 0) return null;
      params[expected.slice(1)] = actual;
    } else if (expected !== actual) {
      return null;
    }
  }
  return pathParts.length === expectedSegments.length ? params : null;
}

// Finds a route by path and method. Unknown paths are 404; a known path with
// another method is 405 with an Allow header.
export function matchRoute(routes: readonly Route[], method: string, pathname: string): RouteMatch {
  const normalizedMethod = method.toUpperCase();
  let firstMatch: { route: Route; params: Record<string, string> } | null = null;
  const allowed: HttpMethod[] = [];
  for (const route of routes) {
    const params = matchPattern(route.path, pathname);
    if (params === null) continue;
    if (route.method === normalizedMethod) return { kind: 'matched', route, params };
    if (!allowed.includes(route.method)) allowed.push(route.method);
    firstMatch ??= { route, params };
  }
  if (firstMatch && allowed.length > 0) {
    return { kind: 'method_not_allowed', route: firstMatch.route, allowed };
  }
  return { kind: 'not_found' };
}
