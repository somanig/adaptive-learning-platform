import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_DUE_DAYS,
  HomeworkError,
  assignHomework,
  completeHomework,
  learnerHomework,
  type HomeworkPorts,
} from '../homework';
import { MemoryHomeworkStore } from '../memoryHomeworkStore';

// Made-up learner, guardian and topic ids only. No real child data appears here.
const NOW = new Date('2026-01-05T01:00:00.000Z');
const DAY_MS = 24 * 60 * 60 * 1000;

function ports(options: { linked?: boolean; released?: boolean; store?: MemoryHomeworkStore } = {}): HomeworkPorts & { store: MemoryHomeworkStore; tick: (iso: string) => void } {
  const store = options.store ?? new MemoryHomeworkStore();
  let current = NOW;
  let counter = 0;
  return {
    store,
    links: {
      getActiveLink: async () => (options.linked === false ? null : { id: 'link-synthetic-1', status: 'active' }),
    },
    topics: {
      findReleasedTopic: async (topicId) =>
        options.released === false ? null : { id: topicId, title: 'Number bonds to 10' },
    },
    now: () => current,
    newId: () => `homework-${++counter}`,
    tick: (iso: string) => { current = new Date(iso); },
  };
}

test('homework: a parent assigns a released topic and the child sees it', async () => {
  const env = ports();
  const assignment = await assignHomework(env, {
    guardianId: 'guardian-synthetic-1',
    learnerId: 'learner-synthetic-1',
    topicId: 'p1_number_bonds_10',
  });

  assert.equal(assignment.status, 'open');
  assert.equal(assignment.topicTitle, 'Number bonds to 10');
  assert.equal(assignment.completedAt, null);

  const list = await learnerHomework(env, 'learner-synthetic-1');
  assert.equal(list.length, 1);
  assert.equal(list[0]?.topicId, 'p1_number_bonds_10');
  assert.equal(list[0]?.position, 1);
  assert.equal(list[0]?.isOverdue, false);
});

test('homework: the due date defaults to seven days out', async () => {
  const env = ports();
  const assignment = await assignHomework(env, {
    guardianId: 'guardian-synthetic-1',
    learnerId: 'learner-synthetic-1',
    topicId: 'p1_number_bonds_10',
  });

  assert.equal(Date.parse(assignment.dueAt), NOW.getTime() + DEFAULT_DUE_DAYS * DAY_MS);
  assert.equal(assignment.assignedAt, NOW.toISOString());
});

test('homework: a chosen due date is kept', async () => {
  const env = ports();
  const dueAt = '2026-01-09T09:00:00.000Z';
  const assignment = await assignHomework(env, {
    guardianId: 'guardian-synthetic-1',
    learnerId: 'learner-synthetic-1',
    topicId: 'p1_number_bonds_10',
    dueAt,
  });

  assert.equal(assignment.dueAt, dueAt);
});

test('homework: an unlinked guardian cannot assign work', async () => {
  const env = ports({ linked: false });
  await assert.rejects(
    assignHomework(env, { guardianId: 'guardian-synthetic-9', learnerId: 'learner-synthetic-1', topicId: 'p1_number_bonds_10' }),
    (error: unknown) => error instanceof HomeworkError && error.code === 'not_linked',
  );
  assert.deepEqual(await env.store.listByLearner('learner-synthetic-1'), []);
});

test('homework: an unreleased topic cannot be assigned', async () => {
  const env = ports({ released: false });
  await assert.rejects(
    assignHomework(env, { guardianId: 'guardian-synthetic-1', learnerId: 'learner-synthetic-1', topicId: 'p9_unreleased' }),
    (error: unknown) => error instanceof HomeworkError && error.code === 'topic_not_released',
  );
});

test('homework: a due date in the past is refused, and an unreadable one too', async () => {
  const env = ports();
  await assert.rejects(
    assignHomework(env, { guardianId: 'g', learnerId: 'learner-synthetic-1', topicId: 'p1_number_bonds_10', dueAt: '2026-01-01T00:00:00.000Z' }),
    (error: unknown) => error instanceof HomeworkError && error.code === 'due_before_assignment',
  );
  await assert.rejects(
    assignHomework(env, { guardianId: 'g', learnerId: 'learner-synthetic-1', topicId: 'p1_number_bonds_10', dueAt: 'next tuesday' }),
    (error: unknown) => error instanceof HomeworkError && error.code === 'invalid_due_date',
  );
});

test('homework: the child list puts the nearest due date first and finished work last', async () => {
  const env = ports();
  const base = { guardianId: 'guardian-synthetic-1', learnerId: 'learner-synthetic-1' };
  const later = await assignHomework(env, { ...base, topicId: 'p1_later', dueAt: '2026-01-12T01:00:00.000Z' });
  const sooner = await assignHomework(env, { ...base, topicId: 'p1_sooner', dueAt: '2026-01-07T01:00:00.000Z' });
  const done = await assignHomework(env, { ...base, topicId: 'p1_done', dueAt: '2026-01-06T01:00:00.000Z' });
  await completeHomework(env, { learnerId: 'learner-synthetic-1', assignmentId: done.id });

  const list = await learnerHomework(env, 'learner-synthetic-1');
  assert.deepEqual(list.map((entry) => entry.id), [sooner.id, later.id, done.id]);
  assert.deepEqual(list.map((entry) => entry.position), [1, 2, 3]);
});

test('homework: overdue work is marked, and days left counts down', async () => {
  const env = ports();
  const assignment = await assignHomework(env, {
    guardianId: 'guardian-synthetic-1',
    learnerId: 'learner-synthetic-1',
    topicId: 'p1_number_bonds_10',
    dueAt: '2026-01-06T01:00:00.000Z',
  });
  env.tick('2026-01-08T01:00:00.000Z');

  const list = await learnerHomework(env, 'learner-synthetic-1');
  assert.equal(list[0]?.isOverdue, true);
  assert.equal(list[0]?.daysLeft, -2);
  assert.equal(list[0]?.id, assignment.id);
});

test('homework: a child cannot complete another child’s work', async () => {
  const env = ports();
  const assignment = await assignHomework(env, {
    guardianId: 'guardian-synthetic-1',
    learnerId: 'learner-synthetic-1',
    topicId: 'p1_number_bonds_10',
  });

  await assert.rejects(
    completeHomework(env, { learnerId: 'learner-synthetic-2', assignmentId: assignment.id }),
    (error: unknown) => error instanceof HomeworkError && error.code === 'not_found',
  );
  assert.equal((await env.store.get(assignment.id))?.status, 'open');
});

test('homework: completing twice is quiet, not an error', async () => {
  const env = ports();
  const assignment = await assignHomework(env, {
    guardianId: 'guardian-synthetic-1',
    learnerId: 'learner-synthetic-1',
    topicId: 'p1_number_bonds_10',
  });

  const first = await completeHomework(env, { learnerId: 'learner-synthetic-1', assignmentId: assignment.id });
  const second = await completeHomework(env, { learnerId: 'learner-synthetic-1', assignmentId: assignment.id });

  assert.equal(first.status, 'done');
  assert.equal(second.completedAt, first.completedAt);
});

test('homework: one child’s list never shows another child’s work', async () => {
  const env = ports();
  await assignHomework(env, { guardianId: 'g1', learnerId: 'learner-synthetic-1', topicId: 'p1_a' });
  await assignHomework(env, { guardianId: 'g2', learnerId: 'learner-synthetic-2', topicId: 'p1_b' });

  const list = await learnerHomework(env, 'learner-synthetic-1');
  assert.deepEqual(list.map((entry) => entry.learnerId), ['learner-synthetic-1']);
});
