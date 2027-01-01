import { recordReviewDecision, setUserEnabled, setUserRole } from '../../admin';
import { AppError, requireEnum } from '../../shared';
import type { WorkerDeps } from '../deps';
import { readJsonObject } from '../requestBody';
import type { Route } from '../router';

const ADMIN_ROLES = ['student', 'guardian', 'admin'] as const;

function adminResult(
  result: { ok: boolean; status: number; error?: string },
): { status: number; body: { error: string } } {
  return { status: result.status, body: { error: result.error ?? 'The change could not be saved.' } };
}

type AccountUpdateResult =
  | { failure: { status: number; body: { error: string } } }
  | { body: { updated: boolean; account: { uid: string; role: string; enabled: boolean } } };

async function updateAccount(
  deps: WorkerDeps,
  actor: { userId: string },
  uid: string,
  body: Record<string, unknown>,
): Promise<AccountUpdateResult> {
  const hasRole = body.role !== undefined;
  const hasEnabled = body.enabled !== undefined;
  if (!hasRole && !hasEnabled) {
    throw new AppError('bad_request', 'A role or enabled value is required.');
  }
  if (hasRole) requireEnum(body.role, ADMIN_ROLES, 'role');
  if (hasEnabled && typeof body.enabled !== 'boolean' && body.enabled !== 0 && body.enabled !== 1) {
    throw new AppError('bad_request', 'Enabled must be true or false.');
  }
  if (uid === actor.userId && hasRole) {
    throw new AppError('forbidden', 'You cannot change your own role.');
  }
  if (uid === actor.userId && hasEnabled && (body.enabled === false || body.enabled === 0)) {
    throw new AppError('forbidden', 'You cannot disable your own account.');
  }
  const current = await deps.adminStore.getUser(uid);
  if (!current) throw new AppError('not_found', 'Account not found.');

  const actorRef = { id: actor.userId, role: 'admin' as const };
  if (hasRole) {
    const changed = await setUserRole(deps.adminStore, actorRef, { userId: uid, role: body.role });
    if (!changed.ok) return { failure: adminResult(changed) };
  }
  if (hasEnabled) {
    const changed = await setUserEnabled(deps.adminStore, actorRef, {
      userId: uid,
      enabled: body.enabled === true || body.enabled === 1,
    });
    if (!changed.ok) return { failure: adminResult(changed) };
  }
  const account = await deps.adminStore.getUser(uid);
  if (!account) throw new AppError('not_found', 'Account not found.');
  return {
    body: {
      updated: account.role !== current.role || account.enabled !== current.enabled,
      account: { uid: account.id, role: account.role, enabled: account.enabled },
    },
  };
}

async function updateStudentProfile(
  deps: WorkerDeps,
  uid: string,
  body: Record<string, unknown>,
) {
  const level = body.level;
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 1 || level > 6) {
    throw new AppError('bad_request', 'Level must be a whole number from 1 to 6.');
  }
  if (level < 5 && body.pathway !== null && body.pathway !== undefined) {
    throw new AppError('bad_request', 'Primary 1-4 students must have no pathway.');
  }
  if (level >= 5 && body.pathway !== 'standard' && body.pathway !== 'foundation') {
    throw new AppError('bad_request', 'Primary 5-6 students must use Standard or Foundation.');
  }
  const profile = await deps.guardianStore.getLearnerProfile(uid);
  if (!profile || profile.persona !== 'student') throw new AppError('not_found', 'Student not found.');
  const now = (deps.now ?? (() => new Date()))().toISOString();
  await deps.guardianStore.putLearnerProfile({
    ...profile,
    primaryLevel: level,
    mathsPathway: level >= 5 ? (body.pathway as 'standard' | 'foundation') : null,
    updatedAt: now,
  });
  return { updated: true };
}

export const adminWriteRoutes: Route[] = [
  {
    id: 'admin.accounts.update',
    method: 'PATCH',
    path: '/api/admin/accounts/:uid',
    auth: { roles: ['admin'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity, params }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      const result = await updateAccount(deps, identity, params.uid ?? '', body);
      if ('failure' in result) return result.failure;
      return { body: result.body };
    },
  },
  {
    id: 'admin.users.update',
    method: 'PATCH',
    path: '/api/admin/users/:uid',
    auth: { roles: ['admin'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity, params }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      const result = await updateAccount(deps, identity, params.uid ?? '', body);
      if ('failure' in result) return result.failure;
      return { body: result.body };
    },
  },
  {
    id: 'admin.students.profile.update',
    method: 'PATCH',
    path: '/api/admin/students/:uid/profile',
    auth: { roles: ['admin'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, params }) => {
      const body = await readJsonObject(request);
      return { body: await updateStudentProfile(deps, params.uid ?? '', body) };
    },
  },
  {
    id: 'admin.review.decision.create',
    method: 'POST',
    path: '/api/review/:topicId/:questionId',
    auth: { roles: ['reviewer', 'admin'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity, params }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      const result = await recordReviewDecision(
        deps.adminStore,
        { id: identity.userId, role: identity.role },
        {
          topicId: params.topicId,
          itemId: params.questionId,
          dimension: body.dimension,
          decision: body.decision,
          note: body.note,
          digest: body.digest,
        },
        { now: deps.now },
      );
      return result.ok ? { body: { saved: true } } : adminResult(result);
    },
  },
];
