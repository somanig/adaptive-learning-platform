import { GuardianError } from './errors';
import type {
  ConsentRecord,
  DataRequest,
  GuardianActor,
  GuardianClock,
  GuardianLink,
  GuardianStore,
  LearnerAttempt,
  LearnerProfile,
} from './ports';
import { assertGuardianRole } from './roles';
import { isoNow, requireText } from './validation';

// Child data export ported from medhora/worker/guardian.ts. Only the linked
// guardian can export, and the export holds only that child's records.

export interface ChildExport {
  requestId: string;
  status: 'done';
  exportedAt: string;
  profile: LearnerProfile | null;
  attempts: LearnerAttempt[];
  links: GuardianLink[];
  consents: ConsentRecord[];
}

export async function buildChildExport(
  store: GuardianStore,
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
  const profile = await store.getLearnerProfile(learnerId);
  const attempts = await store.listLearnerAttempts(learnerId);
  const links = await store.listLinksByLearner(learnerId);
  const consents = await store.listConsentsForGuardianChild(learnerId, actor.userId);
  await store.completeDataRequest(requestId, now, false);
  return {
    requestId,
    status: 'done',
    exportedAt: now,
    profile,
    attempts,
    links,
    consents,
  };
}
