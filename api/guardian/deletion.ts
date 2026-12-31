import { GuardianError } from './errors';
import type {
  AuditSink,
  DataRequest,
  GuardianActor,
  GuardianClock,
  GuardianStore,
} from './ports';
import { assertGuardianRole } from './roles';
import { isoNow, requireText } from './validation';

// Child data deletion ported from medhora/worker/guardian.ts and the pilot's
// deletion_requests/deletion_audit flow. One audit line stays, with no child
// data: the data request has learnerId = null and the audit entry holds counts.

export interface DeletionCounts {
  learnerAttemptsDeleted: number;
  learnerProfileDeleted: number;
  learnerAccountDeleted: number;
  consentsDeleted: number;
  linksDeleted: number;
}

export interface DeletionResult {
  requestId: string;
  status: 'done';
  completedAt: string;
  deleted: DeletionCounts;
}

export async function deleteChildData(
  store: GuardianStore,
  audit: AuditSink,
  actor: GuardianActor,
  rawLearnerId: unknown,
  clock: GuardianClock = () => new Date(),
): Promise<DeletionResult> {
  assertGuardianRole(actor);
  const learnerId = requireText(rawLearnerId, 'learnerId');
  const link = await store.getActiveLink(actor.userId, learnerId);
  if (!link) {
    throw new GuardianError('link_required', 403, 'No active guardian link for this child.');
  }
  const now = isoNow(clock);
  const requestId = crypto.randomUUID();
  // Keep the request line without the child id so no child data remains.
  const request: DataRequest = {
    id: requestId,
    type: 'delete',
    requestedBy: actor.userId,
    learnerId: null,
    status: 'pending',
    createdAt: now,
    completedAt: null,
  };
  await store.createDataRequest(request);
  const deleted: DeletionCounts = {
    learnerAttemptsDeleted: await store.deleteLearnerAttempts(learnerId),
    learnerProfileDeleted: await store.deleteLearnerProfile(learnerId),
    learnerAccountDeleted: await store.deleteLearnerAccount(learnerId),
    consentsDeleted: await store.deleteConsentsByLearner(learnerId),
    linksDeleted: await store.deleteLinksByLearner(learnerId),
  };
  await store.completeDataRequest(requestId, now, true);
  await audit.record({
    id: crypto.randomUUID(),
    actor: actor.userId,
    action: 'guardian.data_deleted',
    target: null,
    at: now,
    counts: { ...deleted },
  });
  return { requestId, status: 'done', completedAt: now, deleted };
}
