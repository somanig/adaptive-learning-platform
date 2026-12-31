import { appendAuditLine } from './auditView';
import { isValidId, nowIso, type AdminWriteOptions } from './clock';
import type { AdminActor, AdminRole, AdminStore, AdminUser } from './ports';
import { isKnownRole, requireAdminActor, requireEnabledAdmin } from './roles';

export interface AdminUsersResult {
  ok: boolean;
  status: 200 | 400 | 403 | 404;
  error?: string;
  users?: AdminUser[];
  user?: AdminUser;
}

export interface UserSearchOptions {
  search?: string;
}

/**
 * List users for staff. Ported from medhora listStudents search behaviour and
 * cloudflare enrollment listing: admin only, safe fields only, id search.
 */
export async function listUsers(
  store: AdminStore,
  actor: AdminActor | null | undefined,
  options: UserSearchOptions = {},
): Promise<AdminUsersResult> {
  const guard = requireAdminActor(actor);
  if (!guard.ok) return { ok: false, status: 403, error: guard.error };

  let term = '';
  if (options.search !== undefined) {
    if (typeof options.search !== 'string' || options.search.length > 100) {
      return { ok: false, status: 400, error: 'Search must be 100 characters or fewer.' };
    }
    term = options.search.trim().toLowerCase();
  }

  const users = await store.listUsers();
  const filtered = term
    ? users.filter((user) => user.id.toLowerCase().includes(term))
    : users;
  return {
    ok: true,
    status: 200,
    users: filtered
      .map((user) => ({ id: user.id, role: user.role, enabled: user.enabled, createdAt: user.createdAt }))
      .sort((left, right) => left.id.localeCompare(right.id)),
  };
}

export interface SetEnabledInput {
  userId: unknown;
  enabled: unknown;
}

/** Toggle one enabled flag. Ported from the admin enrollment approval path. */
export async function setUserEnabled(
  store: AdminStore,
  actor: AdminActor | null | undefined,
  input: SetEnabledInput,
  options: AdminWriteOptions = {},
): Promise<AdminUsersResult> {
  const guard = await requireEnabledAdmin(store, actor);
  if (!guard.ok || !actor) return { ok: false, status: 403, error: guard.error };
  if (!isValidId(input.userId)) {
    return { ok: false, status: 400, error: 'Invalid user identifier.' };
  }
  if (typeof input.enabled !== 'boolean') {
    return { ok: false, status: 400, error: 'Enabled must be true or false.' };
  }
  const user = await store.getUser(input.userId);
  if (!user) return { ok: false, status: 404, error: 'User not found.' };

  const updated: AdminUser = { ...user, enabled: input.enabled };
  await store.putUser(updated);
  await appendAuditLine(
    store,
    {
      actor: actor.id,
      action: input.enabled ? 'user.enabled' : 'user.disabled',
      target: updated.id,
    },
    options,
  );
  return { ok: true, status: 200, user: updated };
}

export interface SetRoleInput {
  userId: unknown;
  role: unknown;
}

/** Change one role. Unknown roles are refused, never treated as admin. */
export async function setUserRole(
  store: AdminStore,
  actor: AdminActor | null | undefined,
  input: SetRoleInput,
  options: AdminWriteOptions = {},
): Promise<AdminUsersResult> {
  const guard = await requireEnabledAdmin(store, actor);
  if (!guard.ok || !actor) return { ok: false, status: 403, error: guard.error };
  if (!isValidId(input.userId)) {
    return { ok: false, status: 400, error: 'Invalid user identifier.' };
  }
  if (!isKnownRole(input.role)) {
    return { ok: false, status: 400, error: 'Role must be student, guardian, reviewer or admin.' };
  }
  const role: AdminRole = input.role;
  const user = await store.getUser(input.userId);
  if (!user) return { ok: false, status: 404, error: 'User not found.' };

  const updated: AdminUser = { ...user, role };
  await store.putUser(updated);
  await appendAuditLine(
    store,
    { actor: actor.id, action: 'user.role_changed', target: updated.id },
    options,
  );
  return { ok: true, status: 200, user: updated };
}

/** Ported getEnabledRole check: a disabled account has no effective role. */
export async function readUser(
  store: AdminStore,
  actor: AdminActor | null | undefined,
  userId: unknown,
): Promise<AdminUsersResult> {
  const guard = requireAdminActor(actor);
  if (!guard.ok) return { ok: false, status: 403, error: guard.error };
  if (!isValidId(userId)) {
    return { ok: false, status: 400, error: 'Invalid user identifier.' };
  }
  const user = await store.getUser(userId);
  if (!user) return { ok: false, status: 404, error: 'User not found.' };
  return {
    ok: true,
    status: 200,
    user: { id: user.id, role: user.role, enabled: user.enabled, createdAt: user.createdAt },
  };
}

export function fixedNow(options: AdminWriteOptions = {}): string {
  return nowIso(options);
}
