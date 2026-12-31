import { isValidId } from './clock';
import {
  REVIEW_DIMENSIONS,
  type AdminStore,
  type ReviewDecisionRecord,
  type ReviewQueueItem,
} from './ports';
import { evaluateReviewChecks } from './reviewChecks';
import { isTopicReleased } from './reviewQueue';

export interface ReleaseGateIssue {
  code: string;
  message: string;
  itemId?: string;
  ordinal?: number;
}

export interface TopicReleaseGate {
  topicId: string;
  topicExists: boolean;
  canRelease: boolean;
  reasons: string[];
  issues: ReleaseGateIssue[];
  questionCount: number;
  approvedCount: number;
  digest: string | null;
  released: boolean;
}

const REQUIRED_APPROVERS = 2;

function currentDecisions(
  decisions: readonly ReviewDecisionRecord[],
  item: ReviewQueueItem,
): ReviewDecisionRecord[] {
  return decisions.filter((decision) =>
    decision.itemId === item.id
    && decision.topicId === item.topicId
    && decision.digest === item.digest,
  );
}

/**
 * Ported from cloudflare /api/release and evaluateTopicReleaseGate. A topic
 * can be released only when every question has two independent approvals in
 * every required dimension, no change request, and all stored checks pass.
 */
export async function evaluateTopicReleaseGate(
  store: AdminStore,
  topicId: string,
): Promise<TopicReleaseGate> {
  if (!isValidId(topicId)) {
    return {
      topicId,
      topicExists: false,
      canRelease: false,
      reasons: ['A valid topic identifier is required.'],
      issues: [{ code: 'invalid_topic_id', message: 'A valid topic identifier is required.' }],
      questionCount: 0,
      approvedCount: 0,
      digest: null,
      released: false,
    };
  }

  const topic = await store.getTopic(topicId);
  if (!topic) {
    return {
      topicId,
      topicExists: false,
      canRelease: false,
      reasons: [`Topic "${topicId}" was not found.`],
      issues: [{ code: 'topic_not_found', message: `Topic "${topicId}" was not found.` }],
      questionCount: 0,
      approvedCount: 0,
      digest: null,
      released: false,
    };
  }

  const [items, decisions, releases] = await Promise.all([
    store.listReviewQueue(topicId),
    store.listReviewDecisions({ topicId }),
    store.listReleases(topicId),
  ]);
  const ordered = [...items].sort((left, right) => left.ordinal - right.ordinal || left.id.localeCompare(right.id));
  const issues: ReleaseGateIssue[] = [];
  let approvedCount = 0;

  if (ordered.length === 0) {
    issues.push({
      code: 'topic_has_no_questions',
      message: `Topic "${topicId}" has no questions.`,
    });
  }
  if (ordered.length !== topic.questionCount) {
    issues.push({
      code: 'question_count_mismatch',
      message: `Topic "${topicId}" expects ${topic.questionCount} questions but has ${ordered.length}.`,
    });
  }

  for (const item of ordered) {
    const label = `Question "${item.id}" (ordinal ${item.ordinal})`;
    if (item.digest !== topic.digest) {
      issues.push({
        code: `item:${item.id}:topic_digest_mismatch`,
        message: `${label} does not match the current topic content digest.`,
        itemId: item.id,
        ordinal: item.ordinal,
      });
    }
    for (const check of evaluateReviewChecks(item).filter((entry) => !entry.passed)) {
      issues.push({
        code: `item:${item.id}:${check.code}`,
        message: `${label} failed check "${check.label}": ${check.message}`,
        itemId: item.id,
        ordinal: item.ordinal,
      });
    }

    const itemDecisions = currentDecisions(decisions, item);
    if (itemDecisions.some((decision) => decision.decision === 'changes_requested')) {
      issues.push({
        code: `item:${item.id}:changes_requested`,
        message: `${label} has a change request and cannot be released.`,
        itemId: item.id,
        ordinal: item.ordinal,
      });
    }

    let itemReady = true;
    for (const dimension of REVIEW_DIMENSIONS) {
      const approvers = new Set(
        itemDecisions
          .filter((decision) => decision.dimension === dimension && decision.decision === 'approve')
          .map((decision) => decision.actorId),
      );
      if (approvers.size < REQUIRED_APPROVERS) {
        itemReady = false;
        issues.push({
          code: `item:${item.id}:${dimension}_missing_approval`,
          message: `${label} needs ${REQUIRED_APPROVERS} independent approvals for ${dimension}.`,
          itemId: item.id,
          ordinal: item.ordinal,
        });
      }
    }
    if (itemReady) approvedCount += 1;
  }

  return {
    topicId,
    topicExists: true,
    canRelease: issues.length === 0 && ordered.length > 0,
    reasons: issues.map((issue) => issue.message),
    issues,
    questionCount: ordered.length,
    approvedCount,
    digest: topic.digest,
    released: isTopicReleased(releases, topic),
  };
}
