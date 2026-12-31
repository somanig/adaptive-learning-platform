import type { AdminWriteOptions } from '../clock';
import {
  MemoryAdminStore,
  type MemoryAdminSeed,
} from '../memory';
import type {
  AdminActor,
  AdminTopic,
  AdminUser,
  ReviewQueueItem,
} from '../ports';
import { recordReviewDecision } from '../reviewDecision';

export const adminOne: AdminActor = { id: 'admin-1', role: 'admin' };
export const adminTwo: AdminActor = { id: 'admin-2', role: 'admin' };
export const reviewer: AdminActor = { id: 'reviewer-1', role: 'reviewer' };
export const student: AdminActor = { id: 'student-1', role: 'student' };
export const guardian: AdminActor = { id: 'guardian-1', role: 'guardian' };
export const unknownRole: AdminActor = { id: 'outsider-1', role: 'owner' };
export const missingActor: AdminActor | null = null;

export function makeOptions(start = '2026-12-31T10:00:00.000Z'): AdminWriteOptions {
  let counter = 0;
  return {
    now: () => new Date(start),
    createId: () => `id-${++counter}`,
  };
}

export function makeUser(
  id: string,
  role: string,
  enabled = true,
  createdAt = '2026-01-01T00:00:00.000Z',
): AdminUser {
  return { id, role, enabled, createdAt };
}

export function baseUsers(): AdminUser[] {
  return [
    makeUser('admin-1', 'admin'),
    makeUser('admin-2', 'admin'),
    makeUser('reviewer-1', 'reviewer'),
    makeUser('student-1', 'student'),
    makeUser('student-2', 'student', false),
    makeUser('guardian-1', 'guardian'),
  ];
}

export function makeTopic(
  id: string,
  overrides: Partial<AdminTopic> = {},
): AdminTopic {
  return {
    id,
    title: `Synthetic topic ${id}`,
    pathway: 'P6 Standard',
    digest: 'v1',
    questionCount: 1,
    ...overrides,
  };
}

export function makeQueueItem(
  topicId: string,
  id: string,
  ordinal: number,
  overrides: Partial<ReviewQueueItem> = {},
): ReviewQueueItem {
  return {
    id,
    topicId,
    ordinal,
    purpose: 'guided_practice',
    prompt: `Synthetic: what is 6 x 7 for ${id}?`,
    answer: '42',
    digest: 'v1',
    reviewPass: 1,
    valid: true,
    publicationStatus: 'published',
    quarantineStatus: 'none',
    requiresHumanReview: false,
    answerSelfCheckPassed: true,
    ...overrides,
  };
}

export function makeStore(seed: MemoryAdminSeed = {}): MemoryAdminStore {
  return new MemoryAdminStore({
    users: baseUsers(),
    topics: [makeTopic('topic-a')],
    reviewQueue: [makeQueueItem('topic-a', 'question-a', 0)],
    ...seed,
  });
}

export async function approveEveryDimension(
  store: MemoryAdminStore,
  topicId: string,
  itemId: string,
  digest: string,
): Promise<void> {
  for (const actor of [adminOne, adminTwo]) {
    for (const dimension of ['curriculum', 'mathematics', 'hintSafety'] as const) {
      const result = await recordReviewDecision(
        store,
        actor,
        { topicId, itemId, dimension, decision: 'approve', note: 'Synthetic approval.', digest },
        makeOptions(),
      );
      if (!result.ok) throw new Error(result.error ?? 'Approval failed.');
    }
  }
}

export async function requestChanges(
  store: MemoryAdminStore,
  actor: AdminActor,
  topicId: string,
  itemId: string,
  digest: string,
  dimension: 'curriculum' | 'mathematics' | 'hintSafety' = 'mathematics',
): Promise<void> {
  const result = await recordReviewDecision(
    store,
    actor,
    {
      topicId, itemId, dimension, decision: 'changes_requested',
      note: 'Synthetic change request.', digest,
    },
    makeOptions(),
  );
  if (!result.ok) throw new Error(result.error ?? 'Change request failed.');
}
