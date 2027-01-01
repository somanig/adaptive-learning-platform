import {
  type ItemReview,
  type ReviewDecision,
} from '../../content';
import {
  releaseObjective,
  releaseObjectives,
  withdrawObjective,
  withdrawObjectives,
  type RefusedObjective,
} from '../../content/reviewRelease';
import { decideItemReview, signOffPassingItems } from '../../content/reviewSignoff';
import { AppError } from '../../shared';
import type { WorkerDeps } from '../deps';
import { readJsonObject } from '../requestBody';
import type { Route } from '../router';

function reviewOptions(deps: WorkerDeps): { now?: () => Date } {
  return deps.now ? { now: deps.now } : {};
}

function reviewActor(identity: { userId: string; role: string }): { id: string; role: 'reviewer' | 'admin' } {
  if (identity.role !== 'reviewer' && identity.role !== 'admin') {
    throw new AppError('forbidden', 'Reviewer access required.');
  }
  return { id: identity.userId, role: identity.role };
}

function decisionFrom(value: unknown): ReviewDecision | null {
  if (value === 'approved' || value === 'approve') return 'approve';
  if (value === 'rejected' || value === 'reject') return 'reject';
  if (value === 'needs_changes') return 'needs_changes';
  return null;
}

// The old sign-off table used snake_case column names. Keep that reply shape
// for the MEDHORA review screens while the content module keeps camelCase.
function medhoraSignoff(review: ItemReview, topicId: string) {
  return {
    question_id: review.itemId,
    topic_id: topicId,
    review_pass: review.reviewPass,
    content_hash: review.contentHash,
    decision: review.decision === 'approve' ? 'approved' : review.decision === 'reject' ? 'rejected' : review.decision,
    comment: review.notes,
    reviewer_uid: review.reviewerId,
    created_at: review.at,
  };
}

function refusedTopics(refused: readonly RefusedObjective[]) {
  return refused.map((entry) => ({ topicId: entry.objectiveId, reasons: entry.reasons }));
}

function topicIdsFrom(body: Record<string, unknown>): string[] {
  if (Array.isArray(body.topicIds)) return body.topicIds.filter((id): id is string => typeof id === 'string');
  if (typeof body.topicId === 'string') return [body.topicId];
  return [];
}

async function saveSignoff(deps: WorkerDeps, identity: { userId: string; role: string }, params: {
  topicId?: string;
  questionId?: string;
  body: Record<string, unknown>;
}) {
  const topicId = params.topicId ?? '';
  const questionId = params.questionId ?? '';
  const item = await deps.contentStore.getItem(questionId);
  if (!item || item.objectiveId !== topicId) {
    return { status: 404, body: { error: 'Question not found in this topic.' } };
  }
  const decision = decisionFrom(params.body.decision);
  if (!decision) return { status: 400, body: { error: 'Decision must be approved or rejected.' } };
  if (typeof params.body.comment !== 'string') {
    return { status: 400, body: { error: 'A decision and a short comment are required.' } };
  }
  if (
    params.body.expectedContentHash !== undefined
    && (typeof params.body.expectedContentHash !== 'string' || params.body.expectedContentHash.length > 128)
  ) {
    return { status: 400, body: { error: 'Invalid content hash.' } };
  }
  const result = await decideItemReview(
    deps.contentStore,
    questionId,
    decision,
    params.body.comment,
    reviewActor(identity),
    {
      ...reviewOptions(deps),
      ...(typeof params.body.expectedContentHash === 'string'
        ? { expectedContentHash: params.body.expectedContentHash }
        : {}),
    },
  );
  if (!result.ok || !result.review) {
    return { status: result.status, body: { error: result.error ?? 'Sign-off failed.' } };
  }
  return {
    body: {
      saved: true,
      signoff: medhoraSignoff(result.review, topicId),
      contentHash: result.review.contentHash,
      reviewPass: result.review.reviewPass,
    },
  };
}

export const reviewRoutes: Route[] = [
  {
    id: 'review.signoff.create',
    method: 'POST',
    path: '/api/signoff/:topicId/:questionId',
    auth: { roles: ['reviewer', 'admin'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity, params }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      return saveSignoff(deps, identity, { ...params, body });
    },
  },
  {
    id: 'review.signoff.batch',
    method: 'POST',
    path: '/api/signoff-batch/:topicId',
    auth: { roles: ['reviewer', 'admin'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity, params }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      if (typeof body.comment !== 'string') {
        return { status: 400, body: { error: 'A short comment is required.' } };
      }
      const result = await signOffPassingItems(
        deps.contentStore,
        params.topicId ?? '',
        reviewActor(identity),
        body.comment,
        reviewOptions(deps),
      );
      return result.ok
        ? { body: { approved: result.approved, skipped: result.skipped } }
        : { status: result.status, body: { error: result.error ?? 'Batch sign-off failed.' } };
    },
  },
  {
    id: 'review.release.batch',
    method: 'POST',
    path: '/api/release-batch',
    auth: { roles: ['admin'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      const ids = topicIdsFrom(body);
      if (!ids.length || ids.length > 50) {
        return { status: 400, body: { error: 'Invalid topic list.' } };
      }
      const result = await releaseObjectives(
        deps.contentStore,
        ids,
        reviewActor(identity),
        reviewOptions(deps),
      );
      return result.ok
        ? { body: { released: true, batchId: result.batchId, releasedTopics: result.released } }
        : {
            status: 409,
            body: {
              released: false,
              refused: refusedTopics(result.refused),
              error: result.error ?? 'One or more topics failed the release gate.',
            },
          };
    },
  },
  {
    id: 'review.withdraw.batch',
    method: 'POST',
    path: '/api/withdraw-batch',
    auth: { roles: ['admin'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      const ids = topicIdsFrom(body);
      if (!ids.length || ids.length > 50) {
        return { status: 400, body: { error: 'Invalid topic list.' } };
      }
      if (typeof body.note !== 'string') {
        return { status: 400, body: { error: 'A reason is required.' } };
      }
      const result = await withdrawObjectives(
        deps.contentStore,
        ids,
        reviewActor(identity),
        body.note,
        reviewOptions(deps),
      );
      return result.ok
        ? { body: { withdrawn: true, batchId: result.batchId, withdrawnTopics: result.withdrawn } }
        : {
            status: 409,
            body: {
              withdrawn: false,
              refused: refusedTopics(result.refused),
              error: result.error ?? 'One or more topics could not be withdrawn.',
            },
          };
    },
  },
  {
    id: 'review.release.create',
    method: 'POST',
    path: '/api/release/:topicId',
    auth: { roles: ['admin'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ deps, identity, params }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const result = await releaseObjective(
        deps.contentStore,
        params.topicId ?? '',
        reviewActor(identity),
        reviewOptions(deps),
      );
      return result.ok
        ? { body: { released: true } }
        : { status: result.status, body: { error: result.error ?? 'Release failed.' } };
    },
  },
  {
    id: 'review.withdraw.create',
    method: 'POST',
    path: '/api/withdraw/:topicId',
    auth: { roles: ['admin'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity, params }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      if (typeof body.note !== 'string' || !body.note.trim() || body.note.length > 1000) {
        return { status: 400, body: { error: 'A reason is required.' } };
      }
      const result = await withdrawObjective(
        deps.contentStore,
        params.topicId ?? '',
        reviewActor(identity),
        body.note,
        reviewOptions(deps),
      );
      return result.ok
        ? { body: { withdrawn: true } }
        : { status: result.status, body: { error: result.error ?? 'Withdrawal failed.' } };
    },
  },
];
