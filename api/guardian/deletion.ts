import { GuardianError } from './errors';
import type {
  AuditSink,
  DataRequest,
  GuardianActor,
  GuardianClock,
  GuardianStore,
  LearnerRecords,
} from './ports';
import { assertGuardianRole } from './roles';
import { isoNow, requireText } from './validation';

// Child data deletion ported from medhora/worker/guardian.ts and the pilot's
// deletion_requests/deletion_audit flow. Every store that keeps child data is
// cleared. One audit line stays, with no child data: the data request has
// learnerId = null and the audit entry holds counts only. Audit lines are never
// deleted.

export interface DeletionCounts {
  learnerProfileDeleted: number;
  learnerAttemptsDeleted: number;
  learnerAccountDeleted: number;
  identityRowDeleted: number;
  sessionsDeleted: number;
  practiceAttemptsDeleted: number;
  misconceptionEventsDeleted: number;
  masteryRecordsDeleted: number;
  masteryLedgerDeleted: number;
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
  records: LearnerRecords,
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
  // Leaf records first so no row is left pointing at a parent that is gone:
  // misconception events reference attempts, and attempts reference sessions.
  const deleted: DeletionCounts = {
    misconceptionEventsDeleted: await records.deleteMisconceptionEvents(learnerId),
    practiceAttemptsDeleted: await records.deletePracticeAttempts(learnerId),
    sessionsDeleted: await records.deleteSessions(learnerId),
    masteryLedgerDeleted: await records.deleteMasteryAppliedAttempts(learnerId),
    masteryRecordsDeleted: await records.deleteMastery(learnerId),
    learnerAttemptsDeleted: await store.deleteLearnerAttempts(learnerId),
    learnerProfileDeleted: await store.deleteLearnerProfile(learnerId),
    learnerAccountDeleted: await store.deleteLearnerAccount(learnerId),
    identityRowDeleted: await records.deleteIdentityRow(learnerId),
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
