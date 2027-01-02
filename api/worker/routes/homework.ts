import { ContentRepository } from '../../content';
import { HomeworkError, assignHomework, completeHomework, learnerHomework, type HomeworkPorts } from '../../guardian';
import { AppError, requireNonEmptyString } from '../../shared';
import type { WorkerDeps } from '../deps';
import { readJsonObject } from '../requestBody';
import type { Route } from '../router';

// TASK-089. A parent assigns a released topic to their own child; the child sees
// it at the top of their list. The parent's identity comes from the token and the
// link, never from the body, so no parent can assign work to a child they are not
// linked to.

const CODE_BY_HOMEWORK_ERROR = {
  not_linked: 'forbidden',
  topic_not_released: 'bad_request',
  invalid_due_date: 'bad_request',
  due_before_assignment: 'bad_request',
  not_found: 'not_found',
} as const;

function homeworkPorts(deps: WorkerDeps): HomeworkPorts {
  const content = new ContentRepository(deps.contentStore);
  return {
    store: deps.homeworkStore,
    links: deps.guardianStore,
    topics: {
      async findReleasedTopic(topicId: string) {
        const releases = await deps.contentStore.listReleases(topicId);
        const released = releases.some((release) => release.active && release.itemIds.length > 0);
        if (!released) return null;
        return { id: topicId, title: content.getObjective(topicId)?.title ?? topicId };
      },
    },
    now: deps.now ?? (() => new Date()),
    newId: () => crypto.randomUUID(),
  };
}

function asAppError(error: unknown): never {
  if (error instanceof HomeworkError) {
    throw new AppError(CODE_BY_HOMEWORK_ERROR[error.code], error.message);
  }
  throw error;
}

export const homeworkRoutes: Route[] = [
  {
    id: 'guardian.homework.create',
    method: 'POST',
    path: '/api/guardian/homework',
    auth: { roles: ['guardian'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      try {
        const assignment = await assignHomework(homeworkPorts(deps), {
          guardianId: identity.userId,
          learnerId: requireNonEmptyString(body.learnerId, 'learnerId'),
          topicId: requireNonEmptyString(body.topicId, 'topicId'),
          dueAt: typeof body.dueAt === 'string' ? body.dueAt : null,
        });
        return { status: 201, body: { assignment } };
      } catch (error) {
        return asAppError(error);
      }
    },
  },
  {
    id: 'guardian.homework.read',
    method: 'GET',
    path: '/api/guardian/homework',
    auth: { roles: ['guardian'] },
    rateLimit: { bucket: 'read' },
    handler: async ({ url, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const learnerId = requireNonEmptyString(url.searchParams.get('learnerId'), 'learnerId');
      const link = await deps.guardianStore.getActiveLink(identity.userId, learnerId);
      if (!link) throw new AppError('forbidden', 'Only a linked guardian can read this child’s homework.');
      const homework = await learnerHomework(homeworkPorts(deps), learnerId);
      return { body: { homework } };
    },
  },
  {
    id: 'learning.homework.read',
    method: 'GET',
    path: '/api/learning/homework',
    auth: { roles: ['student'] },
    rateLimit: { bucket: 'read' },
    handler: async ({ deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const homework = await learnerHomework(homeworkPorts(deps), identity.userId);
      return { body: { homework } };
    },
  },
  {
    id: 'learning.homework.complete',
    method: 'POST',
    path: '/api/learning/homework/complete',
    auth: { roles: ['student'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      try {
        const assignment = await completeHomework(homeworkPorts(deps), {
          learnerId: identity.userId,
          assignmentId: requireNonEmptyString(body.assignmentId, 'assignmentId'),
        });
        return { body: { assignment } };
      } catch (error) {
        return asAppError(error);
      }
    },
  },
];
