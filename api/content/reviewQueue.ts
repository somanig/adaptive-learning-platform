import type { ReviewActor } from './reviewSignoff';
import type {
  ContentItem,
  ContentRelease,
  ContentStore,
  ItemReview,
} from './ports';
import type {
  ConfidentialQuestionRecord,
  PublicQuestionRecord,
  QuestionValidationResult,
} from './types/questionBank';
import {
  evaluateQuestionReviewSource,
  REVIEW_DIMENSIONS,
  type QuestionReviewCheck,
} from './reviewChecks';
import {
  flagTopicQuestions,
  REVIEW_FLAG_SEVERITY,
  reviewHelperQuestionFromRecords,
  type ReviewFlag,
} from './reviewHelper';

export interface ReleaseGateIssue {
  code: string;
  message: string;
  itemId?: string;
}

export interface ObjectiveReleaseGate {
  objectiveId: string;
  objectiveExists: boolean;
  canRelease: boolean;
  reasons: string[];
  issues: ReleaseGateIssue[];
  questionCount: number;
  approvedCount: number;
  released: boolean;
}

export interface ReviewQueueQuestion {
  id: string;
  ordinal: number;
  purpose: string;
  text: string;
  answer: string;
  dimensions: readonly string[];
  checks: QuestionReviewCheck[];
  contentHash: string;
  reviewPass: number;
  signoff: ItemReview | null;
  reviews: readonly ItemReview[];
  status: ContentItem['status'];
  /** Likely problems found by the reviewer helper, worst first. */
  flags: ReviewFlag[];
  /** A student reported this question from practice. */
  reported: boolean;
  /** What puts this question where it is in the queue. Empty for a clean item. */
  reasons: string[];
}

export interface ReviewQueueOptions {
  /**
   * Questions students reported. The report store lands with the report route;
   * until then callers pass nothing and the queue orders on flags alone.
   */
  reportedItemIds?: readonly string[];
}

const REPORTED_REASON = 'A student reported this question from practice.';
const CLEAN_RANK = 100;

export interface ObjectiveReviewQueue {
  objective: {
    id: string;
    title: string;
    pathway: string;
    released: boolean;
  };
  gate: ObjectiveReleaseGate;
  summary: {
    total: number;
    approved: number;
    rejected: number;
    missing: number;
  };
  questions: ReviewQueueQuestion[];
}

export interface ObjectiveReleaseSummary {
  id: string;
  title: string;
  pathway: string;
  questionCount: number;
  released: boolean;
  gate: ObjectiveReleaseGate;
}

interface LoadedQuestion {
  item: ContentItem;
  publicRecord: PublicQuestionRecord | null;
  confidentialRecord: ConfidentialQuestionRecord | null;
  validationRecord: QuestionValidationResult | null;
  reviews: ItemReview[];
  evaluation: Awaited<ReturnType<typeof evaluateQuestionReviewSource>>;
}

async function loadQuestion(
  store: ContentStore,
  item: ContentItem,
): Promise<LoadedQuestion> {
  const [publicRecord, confidentialRecord, validationRecord, reviews] = await Promise.all([
    store.getPublicById(item.id, true),
    store.getConfidentialById(item.id),
    store.getValidationById(item.id),
    store.listReviews(item.id),
  ]);
  const evaluation = await evaluateQuestionReviewSource({
    item,
    publicRecord,
    confidentialRecord,
    validationRecord,
    reviews,
  });
  return { item, publicRecord, confidentialRecord, validationRecord, reviews, evaluation };
}

function activeRelease(
  releases: readonly ContentRelease[],
  objectiveId: string,
): ContentRelease | null {
  return [...releases]
    .filter((release) =>
      release.objectiveId === objectiveId
      && release.active
      && release.itemIds.length > 0,
    )
    .sort((left, right) => {
      if (left.writeSequence !== undefined && right.writeSequence !== undefined) {
        return right.writeSequence - left.writeSequence;
      }
      return right.at.localeCompare(left.at);
    })[0] ?? null;
}

function releaseMatches(
  release: ContentRelease | null,
  questions: readonly LoadedQuestion[],
): boolean {
  if (!release) return false;
  const required = questions.filter((question) =>
    question.item.source === 'bank' && question.item.status !== 'retired',
  );
  if (required.length !== release.itemIds.length) return false;
  return required.every((question) =>
    release.itemIds.includes(question.item.id)
    && release.itemContentHashes[question.item.id] === question.evaluation.contentHash,
  );
}

function buildGate(
  objectiveId: string,
  questions: readonly LoadedQuestion[],
  release: ContentRelease | null,
): ObjectiveReleaseGate {
  const required = questions.filter((question) =>
    question.item.source === 'bank' && question.item.status !== 'retired',
  );
  const issues: ReleaseGateIssue[] = [];
  let approvedCount = 0;

  if (required.length === 0) {
    issues.push({
      code: 'objective_has_no_questions',
      message: `Objective "${objectiveId}" has no releasable bank items.`,
    });
  }

  for (const question of required) {
    const { item, evaluation } = question;
    const label = `Item "${item.id}"`;
    for (const failed of evaluation.checks.filter((entry) => !entry.passed)) {
      issues.push({
        code: `item:${item.id}:${failed.code}`,
        message: `${label} failed check "${failed.label}": ${failed.message}`,
        itemId: item.id,
      });
    }

    if (item.status !== 'approved' && item.status !== 'released') {
      issues.push({
        code: `item:${item.id}:not_approved`,
        message: `${label} is not approved for release.`,
        itemId: item.id,
      });
    }

    if (!evaluation.signoff) {
      const hasHistory = question.reviews.length > 0;
      issues.push({
        code: `item:${item.id}:${hasHistory ? 'stale_signoff' : 'missing_signoff'}`,
        message: hasHistory
          ? `${label} has no sign-off for the current content; its content changed after the last sign-off.`
          : `${label} has no sign-off for review pass ${evaluation.reviewPass}.`,
        itemId: item.id,
      });
    } else if (evaluation.signoff.decision !== 'approve') {
      issues.push({
        code: `item:${item.id}:rejected_signoff`,
        message: `${label} was not approved by reviewer "${evaluation.signoff.reviewerId}".`,
        itemId: item.id,
      });
    } else {
      approvedCount += 1;
    }
  }

  return {
    objectiveId,
    objectiveExists: questions.length > 0,
    canRelease: issues.length === 0 && required.length > 0,
    reasons: issues.map((issue) => issue.message),
    issues,
    questionCount: required.length,
    approvedCount,
    released: releaseMatches(release, questions),
  };
}

function queueRank(question: ReviewQueueQuestion): number {
  if (question.reported) return 0;
  if (question.flags.length === 0) return CLEAN_RANK;
  return 1 + Math.min(...question.flags.map((flag) => REVIEW_FLAG_SEVERITY[flag.code]));
}

export async function getReviewQueue(
  store: ContentStore,
  objectiveId: string,
  options: ReviewQueueOptions = {},
): Promise<ObjectiveReviewQueue | null> {
  if (!objectiveId.trim()) return null;
  const items = (await store.listItems(objectiveId))
    .filter((item) => item.source === 'bank')
    .sort((left, right) => left.id.localeCompare(right.id));
  if (items.length === 0) return null;

  const [questions, releases] = await Promise.all([
    Promise.all(items.map((item) => loadQuestion(store, item))),
    store.listReleases(objectiveId),
  ]);
  const release = activeRelease(releases, objectiveId);
  const gate = buildGate(objectiveId, questions, release);
  const reported = new Set(options.reportedItemIds ?? []);
  const flagsByItem = flagTopicQuestions(questions.map((question) =>
    reviewHelperQuestionFromRecords(
      question.item.id,
      question.publicRecord,
      question.confidentialRecord,
      question.item.stem,
    ),
  ));
  let approved = 0;
  let rejected = 0;
  let missing = 0;

  const queueQuestions = questions.map((question): ReviewQueueQuestion => {
    const signoff = question.evaluation.signoff;
    if (!signoff) missing += 1;
    else if (signoff.decision === 'approve') approved += 1;
    else rejected += 1;
    const flags = flagsByItem.get(question.item.id) ?? [];
    const isReported = reported.has(question.item.id);
    return {
      id: question.item.id,
      ordinal: 0,
      purpose: question.publicRecord?.purpose ?? 'guided_practice',
      text: question.evaluation.text,
      answer: question.evaluation.answer,
      dimensions: REVIEW_DIMENSIONS,
      checks: question.evaluation.checks,
      contentHash: question.evaluation.contentHash,
      reviewPass: question.evaluation.reviewPass,
      signoff,
      reviews: question.reviews,
      status: question.item.status,
      flags,
      reported: isReported,
      reasons: [
        ...(isReported ? [REPORTED_REASON] : []),
        ...flags.map((flag) => flag.reason),
      ],
    };
  });

  queueQuestions.sort((left, right) =>
    queueRank(left) - queueRank(right) || left.id.localeCompare(right.id));
  queueQuestions.forEach((question, index) => {
    question.ordinal = index;
  });

  const firstPublic = questions.find((question) => question.publicRecord)?.publicRecord;
  const title = firstPublic?.objectiveTitle || objectiveId;
  const pathway = firstPublic?.pathway || 'unknown';
  return {
    objective: { id: objectiveId, title, pathway, released: gate.released },
    gate,
    summary: {
      total: queueQuestions.length,
      approved,
      rejected,
      missing,
    },
    questions: queueQuestions,
  };
}

export async function evaluateObjectiveReleaseGate(
  store: ContentStore,
  objectiveId: string,
): Promise<ObjectiveReleaseGate> {
  if (!objectiveId.trim()) {
    return {
      objectiveId,
      objectiveExists: false,
      canRelease: false,
      reasons: ['A valid objective identifier is required.'],
      issues: [{ code: 'invalid_objective_id', message: 'A valid objective identifier is required.' }],
      questionCount: 0,
      approvedCount: 0,
      released: false,
    };
  }
  const items = (await store.listItems(objectiveId))
    .filter((item) => item.source === 'bank');
  const [questions, releases] = await Promise.all([
    Promise.all(items.map((item) => loadQuestion(store, item))),
    store.listReleases(objectiveId),
  ]);
  return buildGate(objectiveId, questions, activeRelease(releases, objectiveId));
}

/** Lists all objectives represented in the bank, including retired-only objectives. */
export async function listObjectiveReleaseGates(
  store: ContentStore,
): Promise<ObjectiveReleaseSummary[]> {
  const [items, releases] = await Promise.all([store.listItems(), store.listReleases()]);
  const bankObjectiveIds = items.filter((item) => item.source === 'bank').map((item) => item.objectiveId);
  const releaseObjectiveIds = releases.flatMap((release) => release.objectiveId ? [release.objectiveId] : []);
  const objectiveIds = [...new Set([...bankObjectiveIds, ...releaseObjectiveIds])].sort();
  const summaries = await Promise.all(objectiveIds.map(async (objectiveId) => {
    const queue = await getReviewQueue(store, objectiveId);
    const gate = queue?.gate ?? await evaluateObjectiveReleaseGate(store, objectiveId);
    return {
      id: objectiveId,
      title: queue?.objective.title ?? objectiveId,
      pathway: queue?.objective.pathway ?? 'unknown',
      questionCount: gate.questionCount,
      released: gate.released,
      gate,
    };
  }));
  return summaries;
}

export async function getObjectiveReleaseAudit(
  store: ContentStore,
  objectiveId: string,
) {
  return store.listReleaseAudits(objectiveId);
}

export async function getObjectiveReviewEvents(
  store: ContentStore,
  objectiveId: string,
) {
  return store.listReviewEvents(objectiveId);
}


export interface ReviewerQueryResult<T> {
  ok: boolean;
  status: 200 | 400 | 403 | 404;
  value?: T;
  error?: string;
}

function reviewerCanRead(actor: ReviewActor): boolean {
  return actor.role === 'reviewer' || actor.role === 'admin';
}

function validReviewerActor(actor: ReviewActor): boolean {
  return /^[A-Za-z0-9_-]{1,128}$/.test(actor.id);
}

export async function getReviewQueueForActor(
  store: ContentStore,
  objectiveId: string,
  actor: ReviewActor,
  options: ReviewQueueOptions = {},
): Promise<ReviewerQueryResult<ObjectiveReviewQueue>> {
  if (!objectiveId.trim() || !validReviewerActor(actor)) {
    return { ok: false, status: 400, error: 'A valid objective and actor are required.' };
  }
  if (!reviewerCanRead(actor)) {
    return { ok: false, status: 403, error: 'Reviewer access required.' };
  }
  const queue = await getReviewQueue(store, objectiveId, options);
  return queue
    ? { ok: true, status: 200, value: queue }
    : { ok: false, status: 404, error: 'Objective not found.' };
}

export async function getObjectiveReleaseGateForActor(
  store: ContentStore,
  objectiveId: string,
  actor: ReviewActor,
): Promise<ReviewerQueryResult<ObjectiveReleaseGate>> {
  if (!objectiveId.trim() || !validReviewerActor(actor)) {
    return { ok: false, status: 400, error: 'A valid objective and actor are required.' };
  }
  if (!reviewerCanRead(actor)) {
    return { ok: false, status: 403, error: 'Reviewer access required.' };
  }
  const gate = await evaluateObjectiveReleaseGate(store, objectiveId);
  return gate.objectiveExists
    ? { ok: true, status: 200, value: gate }
    : { ok: false, status: 404, error: 'Objective not found.' };
}

export async function listObjectiveReleaseGatesForActor(
  store: ContentStore,
  actor: ReviewActor,
): Promise<ReviewerQueryResult<ObjectiveReleaseSummary[]>> {
  if (!validReviewerActor(actor)) {
    return { ok: false, status: 400, error: 'A valid actor is required.' };
  }
  if (!reviewerCanRead(actor)) {
    return { ok: false, status: 403, error: 'Reviewer access required.' };
  }
  return { ok: true, status: 200, value: await listObjectiveReleaseGates(store) };
}

export async function getObjectiveReleaseAuditForActor(
  store: ContentStore,
  objectiveId: string,
  actor: ReviewActor,
): Promise<ReviewerQueryResult<Awaited<ReturnType<ContentStore['listReleaseAudits']>>>> {
  if (!objectiveId.trim() || !validReviewerActor(actor)) {
    return { ok: false, status: 400, error: 'A valid objective and actor are required.' };
  }
  if (!reviewerCanRead(actor)) {
    return { ok: false, status: 403, error: 'Reviewer access required.' };
  }
  return { ok: true, status: 200, value: await store.listReleaseAudits(objectiveId) };
}

export async function getObjectiveReviewEventsForActor(
  store: ContentStore,
  objectiveId: string,
  actor: ReviewActor,
): Promise<ReviewerQueryResult<Awaited<ReturnType<ContentStore['listReviewEvents']>>>> {
  if (!objectiveId.trim() || !validReviewerActor(actor)) {
    return { ok: false, status: 400, error: 'A valid objective and actor are required.' };
  }
  if (!reviewerCanRead(actor)) {
    return { ok: false, status: 403, error: 'Reviewer access required.' };
  }
  return { ok: true, status: 200, value: await store.listReviewEvents(objectiveId) };
}
