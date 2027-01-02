import { ADMIN_ROLES, type AdminActor, type AdminRole, type AdminStore } from './ports';

export interface AdminAccess {
  ok: boolean;
  error?: string;
}

export function isKnownRole(value: unknown): value is AdminRole {
  return typeof value === 'string' && (ADMIN_ROLES as readonly string[]).includes(value);
}

/** Ported from cloudflare/worker.ts admin(user) and medhora requireAdmin. */
export function requireAdminActor(actor: AdminActor | null | undefined): AdminAccess {
  if (!actor || typeof actor.id !== 'string' || !actor.id.trim()) {
    return { ok: false, error: 'Administrator access required.' };
  }
  if (!isKnownRole(actor.role)) {
    return { ok: false, error: 'Administrator access required.' };
  }
  if (actor.role !== 'admin') {
    return { ok: false, error: 'Administrator access required.' };
  }
  return { ok: true };
}

/** Ported from medhora getEnabledRole: disabled or missing users have no role. */
export async function getEnabledRole(
  store: Pick<AdminStore, 'getUser'>,
  uid: string,
): Promise<string | null> {
  if (typeof uid !== 'string' || !uid.trim()) return null;
  const user = await store.getUser(uid);
  if (!user || !user.enabled) return null;
  return user.role;
}

export async function requireEnabledAdmin(
  store: Pick<AdminStore, 'getUser'>,
  actor: AdminActor | null | undefined,
): Promise<AdminAccess> {
  const guard = requireAdminActor(actor);
  if (!guard.ok) return guard;
  if (!actor) return { ok: false, error: 'Administrator access required.' };
  const role = await getEnabledRole(store, actor.id);
  if (role !== 'admin') return { ok: false, error: 'Administrator access required.' };
  return { ok: true };
}

/** A member is any signed-in user with a known role: student, guardian, reviewer or admin. */
export function requireMemberActor(actor: AdminActor | null | undefined): AdminAccess {
  if (!actor || typeof actor.id !== 'string' || !actor.id.trim()) {
    return { ok: false, error: 'Sign in to continue.' };
  }
  if (!isKnownRole(actor.role)) return { ok: false, error: 'Sign in to continue.' };
  return { ok: true };
}
