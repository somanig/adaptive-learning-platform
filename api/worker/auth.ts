import {
  guardRequest,
  lookupOwnProfile,
  readSession,
  type GuardResult,
  type IdentityRole,
} from '../identity';
import type { WorkerDeps } from './deps';

// The worker accepts the three identity roles plus the legacy reviewer role
// that the staff review screens already use. The role still comes only from
// the enabled server-side profile, never from the token or the request body.
export type WorkerRole = IdentityRole | 'reviewer';

export interface WorkerIdentity {
  userId: string;
  role: WorkerRole;
}

export type WorkerGuardResult =
  | { ok: true; identity: WorkerIdentity }
  | { ok: false; response: Response };

function jsonError(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function isAllowedRole(value: unknown, roles: readonly WorkerRole[]): value is WorkerRole {
  return typeof value === 'string' && (roles as readonly string[]).includes(value);
}

// Auth middleware over api/identity. A missing or bad token gives 401 and a
// wrong role gives 403. The identity comes only from the verified token and
// the enabled profile.
export async function guardRoute(
  request: Request,
  deps: WorkerDeps,
  roles: readonly WorkerRole[],
): Promise<WorkerGuardResult> {
  if (!roles.includes('reviewer')) {
    const guarded: GuardResult = await guardRequest(
      request,
      deps.verifier,
      deps.identityStore,
      roles as readonly IdentityRole[],
      deps.nowSeconds?.(),
    );
    return guarded.ok
      ? { ok: true, identity: { userId: guarded.identity.userId, role: guarded.identity.role } }
      : guarded;
  }
  const session = await readSession(
    request.headers.get('Authorization'),
    deps.verifier,
    deps.nowSeconds?.(),
  );
  if (!session.ok) {
    const status = session.status;
    const code = session.code.toUpperCase();
    return {
      ok: false,
      response: jsonError(
        status,
        code,
        status === 503
          ? 'Sign-in verification is temporarily unavailable.'
          : 'A valid sign-in is required.',
      ),
    };
  }
  const profile = await lookupOwnProfile(deps.identityStore, session.session.userId);
  if (!profile.ok) {
    return {
      ok: false,
      response: jsonError(403, 'PROFILE_UNAVAILABLE', 'This account is not enabled.'),
    };
  }
  if (!isAllowedRole(profile.profile.role, roles)) {
    return {
      ok: false,
      response: jsonError(403, 'FORBIDDEN', 'You do not have permission to access this resource.'),
    };
  }
  return {
    ok: true,
    identity: { userId: session.session.userId, role: profile.profile.role },
  };
}
