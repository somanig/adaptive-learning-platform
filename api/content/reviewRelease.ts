import type {
  ContentItem,
  ContentRelease,
  ContentReleaseAudit,
  ContentStore,
  ReviewEvent,
} from './ports';
import type { PublicQuestionRecord } from './types/questionBank';
import { isQuestionEligibleForStudentDelivery } from './lib/questionBankPolicy';
import { getReviewQueue, evaluateObjectiveReleaseGate } from './reviewQueue';
import type { ReviewActor, ReviewReleaseOptions } from './reviewSignoff';

export interface RefusedObjective {
  objectiveId: string;
  reasons: string[];
}

export interface BatchReleaseResult {
  ok: boolean;
  status: 200 | 400 | 403 | 404 | 409;
  batchId: string | null;
  released: string[];
  withdrawn: string[];
  refused: RefusedObjective[];
  error?: string;
}

export interface ReleaseResult {
  ok: boolean;
  status: 200 | 400 | 403 | 404 | 409;
  error?: string;
  release?: ContentRelease;
}

export interface CheckSessionResult {
  ok: boolean;
  status: 200 | 404 | 409;
  item?: ContentItem;
  publicRecord?: PublicQuestionRecord;
  error?: string;
}

const idPattern = /^[A-Za-z0-9_-]{1,128}$/;

function validId(value: string): boolean {
  return typeof value === 'string' && idPattern.test(value);
}

function isAdmin(actor: ReviewActor): boolean {
  return actor.role === 'admin';
}

function nowIso(options: ReviewReleaseOptions): string {
  const value = (options.now ?? (() => new Date()))();
  if (!Number.isFinite(value.getTime())) throw new Error('Invalid clock value.');
  return value.toISOString();
}

function newId(options: ReviewReleaseOptions): string {
  const value = (options.createId ?? (() => crypto.randomUUID()))();
  if (!validId(value)) throw new Error('Generated identifier is invalid.');
  return value;
}

function refused(
  objectiveId: string,
  reasons: string[],
): RefusedObjective {
  return { objectiveId, reasons };
}

function audit(
  options: ReviewReleaseOptions,
  batchId: string,
  action: ContentReleaseAudit['action'],
  objectiveId: string,
  actorId: string,
  at: string,
  itemCount: number,
  approvedCount: number,
  note: string | null,
): ContentReleaseAudit {
  return {
    id: newId(options),
    batchId,
    action,
    objectiveId,
    actorId,
    at,
    itemCount,
    approvedCount,
    note,
  };
}

function reviewEvent(
  options: ReviewReleaseOptions,
  batchId: string,
  objectiveId: string,
  actorId: string,
  at: string,
  itemCount: number,
): ReviewEvent {
  return {
    id: newId(options),
    objectiveId,
    itemId: null,
    actorId,
    action: 'withdraw',
    at,
    details: { batchId, itemCount },
  };
}

/**
 * Prototype-compatible atomic release of one or more objectives. Every gate is
 * checked before the store receives any release, audit or status update.
 */
export async function releaseObjectives(
  store: ContentStore,
  objectiveIds: readonly string[],
  actor: ReviewActor,
  options: ReviewReleaseOptions = {},
): Promise<BatchReleaseResult> {
  const ids = [...new Set(objectiveIds)];
  if (!ids.length || ids.length > 50 || !ids.every(validId) || !validId(actor.id)) {
    return {
      ok: false,
      status: 400,
      batchId: null,
      released: [],
      withdrawn: [],
      refused: [],
      error: 'A valid list of 1 to 50 objectives is required.',
    };
  }
  if (!isAdmin(actor)) {
    return {
      ok: false,
      status: 403,
      batchId: null,
      released: [],
      withdrawn: [],
      refused: [],
      error: 'Administrator access required.',
    };
  }

  const gates = await Promise.all(ids.map((id) => evaluateObjectiveReleaseGate(store, id)));
  const blocked = gates.filter((gate) => !gate.canRelease);
  if (blocked.length) {
    return {
      ok: false,
      status: 409,
      batchId: null,
      released: [],
      withdrawn: [],
      refused: blocked.map((gate) => refused(gate.objectiveId, gate.reasons)),
    };
  }

  const batchId = newId(options);
  const at = nowIso(options);
  const releases: ContentRelease[] = [];
  const audits: ContentReleaseAudit[] = [];
  const updatedItems: ContentItem[] = [];
  for (const gate of gates) {
    const queue = await getReviewQueue(store, gate.objectiveId);
    if (!queue || !queue.gate.canRelease) {
      return {
        ok: false,
        status: 409,
        batchId: null,
        released: [],
        withdrawn: [],
        refused: [refused(gate.objectiveId, ['Objective changed while release was being prepared.'])],
      };
    }
    const questions = queue.questions.filter((question) => question.status !== 'retired');
    const itemIds = questions.map((question) => question.id);
    const itemContentHashes = Object.fromEntries(
      questions.map((question) => [question.id, question.contentHash]),
    );
    const release: ContentRelease = {
      id: newId(options),
      objectiveId: gate.objectiveId,
      itemIds,
      itemContentHashes,
      releasedBy: actor.id,
      at,
      batchId,
      active: true,
    };
    releases.push(release);
    audits.push(audit(
      options,
      batchId,
      'release',
      gate.objectiveId,
      actor.id,
      at,
      itemIds.length,
      gate.approvedCount,
      null,
    ));
    const items = await store.listItems(gate.objectiveId);
    updatedItems.push(...items
      .filter((item) => item.source === 'bank' && item.status !== 'retired')
      .map((item) => ({ ...item, status: 'released' as const })));
  }

  await store.commitReleaseBatch(releases, audits, updatedItems);
  return {
    ok: true,
    status: 200,
    batchId,
    released: gates.map((gate) => gate.objectiveId),
    withdrawn: [],
    refused: [],
  };
}

export async function releaseObjective(
  store: ContentStore,
  objectiveId: string,
  actor: ReviewActor,
  options: ReviewReleaseOptions = {},
): Promise<ReleaseResult> {
  const result = await releaseObjectives(store, [objectiveId], actor, options);
  if (!result.ok) {
    return { ok: false, status: result.status, error: result.error ?? result.refused[0]?.reasons.join(' ') };
  }
  const releases = await store.listReleases(objectiveId);
  const release = [...releases].sort((left, right) => {
    if (left.writeSequence !== undefined && right.writeSequence !== undefined) {
      return right.writeSequence - left.writeSequence;
    }
    return right.at.localeCompare(left.at);
  })[0];
  return release
    ? { ok: true, status: 200, release }
    : { ok: false, status: 409, error: 'Release record was not persisted.' };
}

/** Withdraw one or more currently released objectives with an audit per objective. */
export async function withdrawObjectives(
  store: ContentStore,
  objectiveIds: readonly string[],
  actor: ReviewActor,
  note: string,
  options: ReviewReleaseOptions = {},
): Promise<BatchReleaseResult> {
  const ids = [...new Set(objectiveIds)];
  if (!ids.length || ids.length > 50 || !ids.every(validId) || !validId(actor.id)) {
    return {
      ok: false,
      status: 400,
      batchId: null,
      released: [],
      withdrawn: [],
      refused: [],
      error: 'A valid list of 1 to 50 objectives is required.',
    };
  }
  const reason = note.trim();
  if (!reason || reason.length > 1000) {
    return {
      ok: false,
      status: 400,
      batchId: null,
      released: [],
      withdrawn: [],
      refused: [],
      error: 'A reason of 1 to 1000 characters is required.',
    };
  }
  if (!isAdmin(actor)) {
    return {
      ok: false,
      status: 403,
      batchId: null,
      released: [],
      withdrawn: [],
      refused: [],
      error: 'Administrator access required.',
    };
  }

  const refusedObjectives: RefusedObjective[] = [];
  const releases: ContentRelease[] = [];
  const gates: Awaited<ReturnType<typeof evaluateObjectiveReleaseGate>>[] = [];
  for (const objectiveId of ids) {
    const gate = await evaluateObjectiveReleaseGate(store, objectiveId);
    const history = await store.listReleases(objectiveId);
    const active = [...history]
      .filter((release) => release.active)
      .sort((left, right) => {
        if (left.writeSequence !== undefined && right.writeSequence !== undefined) {
          return right.writeSequence - left.writeSequence;
        }
        return right.at.localeCompare(left.at);
      })[0];
    if (!gate.objectiveExists) {
      refusedObjectives.push(refused(objectiveId, ['Objective was not found.']));
    } else if (!gate.released || !active) {
      refusedObjectives.push(refused(objectiveId, ['Objective is not released.']));
    } else {
      releases.push(active);
      gates.push(gate);
    }
  }
  if (refusedObjectives.length) {
    return {
      ok: false,
      status: 409,
      batchId: null,
      released: [],
      withdrawn: [],
      refused: refusedObjectives,
    };
  }

  const batchId = newId(options);
  const at = nowIso(options);
  const audits = gates.map((gate, index) => audit(
    options,
    batchId,
    'withdraw',
    gate.objectiveId,
    actor.id,
    at,
    releases[index].itemIds.length,
    gate.approvedCount,
    null,
  ));
  const allReleaseHistory = await Promise.all(ids.map((objectiveId) => store.listReleases(objectiveId)));
  const releaseIds = allReleaseHistory.flatMap((history) =>
    history.filter((release) => release.active).map((release) => release.id),
  );
  const updatedItems: ContentItem[] = [];
  const events = gates.map((gate, index) =>
    reviewEvent(options, batchId, gate.objectiveId, actor.id, at, releases[index].itemIds.length),
  );
  for (const objectiveId of ids) {
    const items = await store.listItems(objectiveId);
    updatedItems.push(...items
      .filter((item) => item.source === 'bank' && item.status === 'released')
      .map((item) => ({ ...item, status: 'approved' as const })));
  }
  await store.commitWithdrawalBatch(releaseIds, audits, updatedItems, events);
  return {
    ok: true,
    status: 200,
    batchId,
    released: [],
    withdrawn: ids,
    refused: [],
  };
}

export async function withdrawObjective(
  store: ContentStore,
  objectiveId: string,
  actor: ReviewActor,
  note: string,
  options: ReviewReleaseOptions = {},
): Promise<BatchReleaseResult> {
  return withdrawObjectives(store, [objectiveId], actor, note, options);
}

/** Check-session delivery fails closed unless the current bank snapshot was released. */
export async function getCheckSessionItem(
  store: ContentStore,
  itemId: string,
) : Promise<CheckSessionResult> {
  if (!validId(itemId)) {
    return { ok: false, status: 404, error: 'Content item not found.' };
  }
  const item = await store.getItem(itemId);
  if (!item) return { ok: false, status: 404, error: 'Content item not found.' };
  if (item.source !== 'bank' || item.status !== 'released') {
    return { ok: false, status: 409, error: 'Only released bank items can be served in check sessions.' };
  }
  const [publicRecord, confidentialRecord, validationRecord, releases] = await Promise.all([
    store.getPublicById(itemId, true),
    store.getConfidentialById(itemId),
    store.getValidationById(itemId),
    store.listReleases(item.objectiveId),
  ]);
  if (!publicRecord || !isQuestionEligibleForStudentDelivery(publicRecord)) {
    return { ok: false, status: 409, error: 'The public bank record is not eligible for student delivery.' };
  }
  if (!validationRecord?.isValid || !confidentialRecord) {
    return { ok: false, status: 409, error: 'The question bank record is incomplete or invalid.' };
  }
  const queue = await getReviewQueue(store, item.objectiveId);
  const question = queue?.questions.find((entry) => entry.id === itemId);
  if (!question || question.signoff?.decision !== 'approve') {
    return { ok: false, status: 409, error: 'The item has no current approval.' };
  }
  const active = [...releases]
    .filter((release) => release.active)
    .sort((left, right) => {
      if (left.writeSequence !== undefined && right.writeSequence !== undefined) {
        return right.writeSequence - left.writeSequence;
      }
      return right.at.localeCompare(left.at);
    })[0];
  if (!active || !active.itemIds.includes(itemId)
    || active.itemContentHashes[itemId] !== question.contentHash
    || !queue?.gate.released) {
    return { ok: false, status: 409, error: 'The item has no matching active objective release.' };
  }
  return { ok: true, status: 200, item, publicRecord };
}


export {
  getReviewQueue,
  evaluateObjectiveReleaseGate,
  listObjectiveReleaseGates,
  getReviewQueueForActor,
  getObjectiveReleaseGateForActor,
  listObjectiveReleaseGatesForActor,
  getObjectiveReleaseAudit,
  getObjectiveReviewEvents,
  getObjectiveReleaseAuditForActor,
  getObjectiveReviewEventsForActor,
} from './reviewQueue';
export { submitItemForReview, decideItemReview, signOffPassingItems } from './reviewSignoff';
export type {
  ReviewActor,
  ReviewReleaseOptions,
  ReviewResult,
  BatchSignoffResult,
  ContentActorRole,
} from './reviewSignoff';
