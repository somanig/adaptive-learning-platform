import type { GuardedIdentity } from '../identity';
import { guardRoute } from './auth';
import { recordRequestAudit } from './audit';
import type { WorkerDeps } from './deps';
import {
  internalErrorResponse,
  methodNotAllowedResponse,
  notFoundResponse,
  rateLimitedResponse,
  safeErrorResponse,
} from './errors';
import { jsonResponse } from './http';
import { checkRateLimit, rateLimitSubject } from './rateLimit';
import { matchRoute, type Route, type RouteResult } from './router';

export interface WorkerApp {
  fetch(request: Request): Promise<Response>;
}

interface RouteRun {
  response: Response;
  actor: string | null;
}

// Runs one request: match the route, guard the role, limit the rate, call the
// module, map errors, and write one audit line. No route logic lives here.
export function createApp(routes: readonly Route[], deps: WorkerDeps): WorkerApp {
  return {
    async fetch(request: Request): Promise<Response> {
      return handleRequest(routes, deps, request);
    },
  };
}

async function handleRequest(
  routes: readonly Route[],
  deps: WorkerDeps,
  request: Request,
): Promise<Response> {
  const url = new URL(request.url);
  const match = matchRoute(routes, request.method, url.pathname);
  let actor: string | null = null;
  let target = 'unmatched';
  let response: Response;
  try {
    if (match.kind === 'not_found') {
      response = notFoundResponse();
    } else if (match.kind === 'method_not_allowed') {
      target = match.route.id;
      response = methodNotAllowedResponse(match.allowed);
    } else {
      target = match.route.id;
      const run = await runRoute(match.route, match.params, request, url, deps);
      actor = run.actor;
      response = run.response;
    }
  } catch (error) {
    response = safeErrorResponse(error);
  }
  try {
    await recordRequestAudit(deps.sharedStore, actor, target);
  } catch {
    // Fail closed: a request that cannot be audited gets no success reply.
    response = internalErrorResponse();
  }
  return response;
}

async function runRoute(
  route: Route,
  params: Readonly<Record<string, string>>,
  request: Request,
  url: URL,
  deps: WorkerDeps,
): Promise<RouteRun> {
  let identity: GuardedIdentity | null = null;
  if (route.auth) {
    const guarded = await guardRoute(request, deps, route.auth.roles);
    if (!guarded.ok) return { response: guarded.response, actor: null };
    identity = guarded.identity;
  }
  const subject = rateLimitSubject(identity, request);
  const limit = checkRateLimit(
    deps.rateLimiter,
    deps.monitor,
    route.id,
    route.rateLimit.bucket,
    subject,
  );
  if (!limit.result.allowed) {
    return {
      response: rateLimitedResponse(limit.result.retryAfterMs),
      actor: identity?.userId ?? null,
    };
  }
  const result: RouteResult = await route.handler({ request, url, params, deps, identity });
  return {
    response: jsonResponse(result.body, result.status ?? 200, result.headers),
    actor: identity?.userId ?? null,
  };
}
