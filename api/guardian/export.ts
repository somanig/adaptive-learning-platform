import { GuardianError } from './errors';
import type {
  ConsentRecord,
  DataRequest,
  GuardianActor,
  GuardianClock,
  GuardianLink,
  GuardianStore,
  LearnerAttempt,
  LearnerIdentityRow,
  LearnerMasteryRecord,
  LearnerProfile,
  LearnerRecords,
  LearnerSession,
  MasteryAppliedAttemptRecord,
  MisconceptionEventRecord,
  PracticeAttemptRecord,
} from './ports';
import { assertGuardianRole } from './roles';
import { isoNow, requireText } from './validation';

// Child data export ported from medhora/worker/guardian.ts. Only the linked
// guardian can export, and the export holds only that child's records. Records
// come from every store that keeps child data, reached through the guardian
// store and the learner-records port.

export interface ChildExport {
  requestId: string;
  status: 'done';
  exportedAt: string;
  profile: LearnerProfile | null;
  identityRow: LearnerIdentityRow | null;
  attempts: LearnerAttempt[];
  sessions: LearnerSession[];
  practiceAttempts: PracticeAttemptRecord[];
  misconceptionEvents: MisconceptionEventRecord[];
  mastery: LearnerMasteryRecord[];
  masteryAppliedAttempts: MasteryAppliedAttemptRecord[];
  links: GuardianLink[];
  consents: ConsentRecord[];
}

export async function buildChildExport(
  store: GuardianStore,
  records: LearnerRecords,
  actor: GuardianActor,
  rawLearnerId: unknown,
  clock: GuardianClock = () => new Date(),
): Promise<ChildExport> {
  assertGuardianRole(actor);
  const learnerId = requireText(rawLearnerId, 'learnerId');
  const link = await store.getActiveLink(actor.userId, learnerId);
  if (!link) {
    throw new GuardianError('link_required', 403, 'No active guardian link for this child.');
  }
  const now = isoNow(clock);
  const requestId = crypto.randomUUID();
  const request: DataRequest = {
    id: requestId,
    type: 'export',
    requestedBy: actor.userId,
    learnerId,
    status: 'pending',
    createdAt: now,
    completedAt: null,
  };
  await store.createDataRequest(request);
  const [
    profile,
    identityRow,
    attempts,
    sessions,
    practiceAttempts,
    misconceptionEvents,
    mastery,
    masteryAppliedAttempts,
    links,
    consents,
  ] = await Promise.all([
    store.getLearnerProfile(learnerId),
    records.getIdentityRow(learnerId),
    store.listLearnerAttempts(learnerId),
    records.listSessions(learnerId),
    records.listPracticeAttempts(learnerId),
    records.listMisconceptionEvents(learnerId),
    records.listMastery(learnerId),
    records.listMasteryAppliedAttempts(learnerId),
    store.listLinksByLearner(learnerId),
    store.listConsentsForGuardianChild(learnerId, actor.userId),
  ]);
  await store.completeDataRequest(requestId, now, false);
  return {
    requestId,
    status: 'done',
    exportedAt: now,
    profile,
    identityRow,
    attempts,
    sessions,
    practiceAttempts,
    misconceptionEvents,
    mastery,
    masteryAppliedAttempts,
    links,
    consents,
  };
}
