import type { IdentityStore, TokenVerifier } from './ports';
import { lookupOwnProfile, lookupProfileForCaller } from './profileLookup';
import { requireRole } from './roleGuard';
import { readSession } from './sessionRead';

export type GuardedIdentity = { userId: string; role: 'student' | 'guardian' | 'admin' };
export type GuardResult =
  | { ok: true; identity: GuardedIdentity }
  | { ok: false; response: Response };

function jsonError(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, {
    status,
    headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/json' },
  });
}

export async function guardRequest(
  request: Request,
  verifier: TokenVerifier,
  store: IdentityStore,
  allowedRoles: readonly ('student' | 'guardian' | 'admin')[],
): Promise<GuardResult> {
  const session = await readSession(request.headers.get('Authorization'), verifier);
  if (!session.ok) return { ok: false, response: jsonError(401, session.code.toUpperCase(), 'A valid sign-in is required.') };
  const profile = await lookupOwnProfile(store, session.session.userId);
  if (!profile.ok) return { ok: false, response: jsonError(403, 'PROFILE_UNAVAILABLE', 'This account is not enabled.') };
  const role = requireRole(profile.profile.role, allowedRoles);
  if (!role.ok) return { ok: false, response: jsonError(403, 'FORBIDDEN', 'You do not have permission to access this resource.') };
  return { ok: true, identity: { userId: session.session.userId, role: role.role } };
}

export async function guardProfileRequest(
  request: Request,
  targetId: string,
  verifier: TokenVerifier,
  store: IdentityStore,
): Promise<GuardResult> {
  const session = await readSession(request.headers.get('Authorization'), verifier);
  if (!session.ok) return { ok: false, response: jsonError(401, 'UNAUTHENTICATED', 'A valid sign-in is required.') };
  const caller = await lookupOwnProfile(store, session.session.userId);
  if (!caller.ok || (caller.profile.role !== 'student' && caller.profile.role !== 'guardian' && caller.profile.role !== 'admin')) {
    return { ok: false, response: jsonError(403, 'FORBIDDEN', 'You do not have permission to access this profile.') };
  }
  const result = await lookupProfileForCaller(store, session.session.userId, targetId);
  if (!result.ok) {
    const status = result.reason === 'not_found' ? 404 : 403;
    return { ok: false, response: jsonError(status, 'FORBIDDEN', 'You do not have permission to access this profile.') };
  }
  return { ok: true, identity: { userId: session.session.userId, role: caller.profile.role } };
}
