import { appendAuditLine } from './auditView';
import { isValidId, nowIso, newId, type AdminWriteOptions } from './clock';
import {
  REVIEW_DIMENSIONS,
  type AdminActor,
  type AdminStore,
  type ReviewDecision,
  type ReviewDecisionRecord,
  type ReviewDimension,
} from './ports';
import { requireAdminActor } from './roles';

export interface ReviewDecisionInput {
  topicId: unknown;
  itemId: unknown;
  dimension: unknown;
  decision: unknown;
  note: unknown;
  digest: unknown;
}

export interface ReviewDecisionResult {
  ok: boolean;
  status: 200 | 400 | 403 | 404 | 409;
  error?: string;
  decision?: ReviewDecisionRecord;
}

function isDimension(value: unknown): value is ReviewDimension {
  return typeof value === 'string'
    && (REVIEW_DIMENSIONS as readonly string[]).includes(value);
}

function isDecision(value: unknown): value is ReviewDecision {
  return value === 'approve' || value === 'changes_requested';
}

/**
 * Ported from cloudflare /api/review/:topic/:question and the reviews table:
 * dimension, decision, digest-bound note, one effective decision per reviewer.
 */
export async function recordReviewDecision(
  store: AdminStore,
  actor: AdminActor | null | undefined,
  input: ReviewDecisionInput,
  options: AdminWriteOptions = {},
): Promise<ReviewDecisionResult> {
  const guard = requireAdminActor(actor);
  if (!guard.ok || !actor) return { ok: false, status: 403, error: guard.error };

  if (!isValidId(input.topicId) || !isValidId(input.itemId)) {
    return { ok: false, status: 400, error: 'Invalid review identifiers.' };
  }
  if (!isDimension(input.dimension) || !isDecision(input.decision)) {
    return { ok: false, status: 400, error: 'Invalid review decision.' };
  }
  if (typeof input.note !== 'string' || input.note.length > 1000) {
    return { ok: false, status: 400, error: 'Invalid review note.' };
  }
  const note = input.note.trim();
  if (input.decision === 'changes_requested' && !note) {
    return { ok: false, status: 400, error: 'A note is required when changes are requested.' };
  }
  if (typeof input.digest !== 'string' || !input.digest || input.digest.length > 128) {
    return { ok: false, status: 400, error: 'Invalid content digest.' };
  }

  const items = await store.listReviewQueue(input.topicId);
  const item = items.find((candidate) => candidate.id === input.itemId && candidate.topicId === input.topicId);
  if (!item) return { ok: false, status: 404, error: 'Question not found in this topic.' };
  if (item.digest !== input.digest) {
    return { ok: false, status: 409, error: 'Review belongs to another reviewer or content changed.' };
  }

  const at = nowIso(options);
  const record: ReviewDecisionRecord = {
    id: newId(options),
    itemId: item.id,
    topicId: item.topicId,
    dimension: input.dimension,
    digest: item.digest,
    actorId: actor.id,
    decision: input.decision,
    note,
    at,
  };
  const saved = await store.saveReviewDecision(record);
  if (saved === 'conflict') {
    return { ok: false, status: 409, error: 'Review belongs to another reviewer or content changed.' };
  }
  await appendAuditLine(
    store,
    { actor: actor.id, action: 'review.decision', target: item.id },
    options,
  );
  return { ok: true, status: 200, decision: record };
}

export interface ReviewDecisionsResult {
  ok: boolean;
  status: 200 | 400 | 403;
  error?: string;
  decisions?: ReviewDecisionRecord[];
}

export async function listReviewDecisions(
  store: AdminStore,
  actor: AdminActor | null | undefined,
  topicId?: unknown,
): Promise<ReviewDecisionsResult> {
  const guard = requireAdminActor(actor);
  if (!guard.ok) return { ok: false, status: 403, error: guard.error };
  if (topicId !== undefined && !isValidId(topicId)) {
    return { ok: false, status: 400, error: 'Invalid topic identifier.' };
  }
  const decisions = await store.listReviewDecisions(topicId !== undefined ? { topicId } : {});
  return { ok: true, status: 200, decisions };
}
