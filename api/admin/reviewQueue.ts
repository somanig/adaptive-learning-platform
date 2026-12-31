import { isValidId } from './clock';
import {
  REVIEW_DIMENSIONS,
  type AdminActor,
  type AdminStore,
  type AdminTopic,
  type ReviewCheck,
  type ReviewDecisionRecord,
  type ReviewDimension,
  type ReviewQueueItem,
} from './ports';
import { evaluateReviewChecks } from './reviewChecks';
import { requireAdminActor } from './roles';

export interface ReviewQueueQuestionView {
  id: string;
  topicId: string;
  ordinal: number;
  purpose: string;
  prompt: string;
  answer: string;
  digest: string;
  reviewPass: number;
  dimensions: readonly ReviewDimension[];
  checks: ReviewCheck[];
  decisions: ReviewDecisionRecord[];
  approvalsByDimension: Record<ReviewDimension, string[]>;
  ready: boolean;
}

export interface ReviewQueueResult {
  ok: boolean;
  status: 200 | 400 | 403 | 404;
  error?: string;
  topic?: AdminTopic & { released: boolean };
  summary?: { total: number; approved: number; blocked: number; missing: number };
  questions?: ReviewQueueQuestionView[];
}

export function itemDecisions(
  decisions: readonly ReviewDecisionRecord[],
  item: ReviewQueueItem,
): ReviewDecisionRecord[] {
  return decisions.filter((decision) =>
    decision.itemId === item.id
    && decision.topicId === item.topicId
    && decision.digest === item.digest,
  );
}

/** Distinct approvers per required dimension, ported from treat release SQL check. */
export function approvalsByDimension(
  decisions: readonly ReviewDecisionRecord[],
  item: ReviewQueueItem,
): Record<ReviewDimension, string[]> {
  const result: Record<ReviewDimension, string[]> = {
    curriculum: [],
    mathematics: [],
    hintSafety: [],
  };
  for (const dimension of REVIEW_DIMENSIONS) {
    const approvers = new Set<string>();
    for (const decision of itemDecisions(decisions, item)) {
      if (decision.dimension === dimension && decision.decision === 'approve') {
        approvers.add(decision.actorId);
      }
    }
    result[dimension] = [...approvers].sort();
  }
  return result;
}

export function itemHasChangesRequested(
  decisions: readonly ReviewDecisionRecord[],
  item: ReviewQueueItem,
): boolean {
  return itemDecisions(decisions, item).some((decision) => decision.decision === 'changes_requested');
}

/** A question is ready when every dimension has two independent approvals. */
export function isItemReady(
  decisions: readonly ReviewDecisionRecord[],
  item: ReviewQueueItem,
): boolean {
  if (itemHasChangesRequested(decisions, item)) return false;
  const approvals = approvalsByDimension(decisions, item);
  return REVIEW_DIMENSIONS.every((dimension) => approvals[dimension].length >= 2);
}

export function isTopicReleased(
  releases: readonly { topicId: string; action: string; digest: string | null; active: boolean }[],
  topic: AdminTopic,
): boolean {
  return releases.some((release) =>
    release.topicId === topic.id
    && release.action === 'release'
    && release.active
    && release.digest === topic.digest,
  );
}

/**
 * Ported from cloudflare /api/review-queue/:topic and getReviewQueue. Staff
 * see question text, answer, dimensions, checks and current decisions.
 */
export async function getReviewQueueView(
  store: AdminStore,
  actor: AdminActor | null | undefined,
  topicId: unknown,
): Promise<ReviewQueueResult> {
  const guard = requireAdminActor(actor);
  if (!guard.ok) return { ok: false, status: 403, error: guard.error };
  if (!isValidId(topicId)) {
    return { ok: false, status: 400, error: 'Invalid topic identifier.' };
  }

  const topic = await store.getTopic(topicId);
  if (!topic) return { ok: false, status: 404, error: 'Topic not found.' };

  const [items, decisions, releases] = await Promise.all([
    store.listReviewQueue(topicId),
    store.listReviewDecisions({ topicId }),
    store.listReleases(topicId),
  ]);

  let approved = 0;
  let blocked = 0;
  let missing = 0;
  const questions: ReviewQueueQuestionView[] = [];
  for (const item of [...items].sort((left, right) => left.ordinal - right.ordinal || left.id.localeCompare(right.id))) {
    const itemDecisionList = itemDecisions(decisions, item);
    const checks = evaluateReviewChecks(item);
    const approvals = approvalsByDimension(decisions, item);
    const changesRequested = itemHasChangesRequested(decisions, item);
    const ready = isItemReady(decisions, item) && checks.every((check) => check.passed);
    if (changesRequested) blocked += 1;
    else if (ready) approved += 1;
    else missing += 1;
    questions.push({
      id: item.id,
      topicId: item.topicId,
      ordinal: item.ordinal,
      purpose: item.purpose,
      prompt: item.prompt,
      answer: item.answer,
      digest: item.digest,
      reviewPass: item.reviewPass,
      dimensions: REVIEW_DIMENSIONS,
      checks,
      decisions: itemDecisionList,
      approvalsByDimension: approvals,
      ready,
    });
  }

  return {
    ok: true,
    status: 200,
    topic: { ...topic, released: isTopicReleased(releases, topic) },
    summary: { total: questions.length, approved, blocked, missing },
    questions,
  };
}
