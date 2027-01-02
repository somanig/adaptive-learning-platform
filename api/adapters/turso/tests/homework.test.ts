import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { learnerHomework, type HomeworkPorts } from '../../../guardian/homework';
import { TursoHomeworkStore } from '../homework';
import { openTestDatabase, type TestDatabase } from './tursoTestDb';

let db: TestDatabase;
let store: TursoHomeworkStore;

before(async () => {
  db = await openTestDatabase();
  store = new TursoHomeworkStore(db.sql);
});

after(() => db.close());

function ports(nowIso = '2026-01-06T12:00:00.000Z'): HomeworkPorts {
  return {
    store,
    links: { getActiveLink: async () => ({ id: 'link-synthetic-1' }) },
    topics: { findReleasedTopic: async (topicId) => ({ id: topicId, title: 'Equivalent fractions' }) },
    now: () => new Date(nowIso),
    newId: () => `homework-${Math.random().toString(16).slice(2, 10)}`,
  };
}

const base = {
  learnerId: 'learner-synthetic-1',
  guardianId: 'guardian-synthetic-1',
  topicId: 'p4_equivalent_fractions',
  topicTitle: 'Equivalent fractions',
  assignedAt: '2026-01-05T12:00:00.000Z',
  completedAt: null,
};

test('turso homework: an assignment round-trips', async () => {
  await store.create({ ...base, id: 'homework-synthetic-1', dueAt: '2026-01-12T12:00:00.000Z', status: 'open' });

  const found = await store.get('homework-synthetic-1');
  assert.equal(found?.topicTitle, 'Equivalent fractions');
  assert.equal(found?.status, 'open');
  assert.equal(found?.completedAt, null);
});

test('turso homework: a learner lists only their own work', async () => {
  await store.create({ ...base, id: 'homework-synthetic-2', learnerId: 'learner-synthetic-2', dueAt: '2026-01-12T12:00:00.000Z', status: 'open' });

  const mine = await store.listByLearner('learner-synthetic-1');
  assert.deepEqual(mine.map((entry) => entry.id), ['homework-synthetic-1']);
});

test('turso homework: completing marks it done and stamps the time', async () => {
  await store.create({ ...base, id: 'homework-synthetic-3', dueAt: '2026-01-12T12:00:00.000Z', status: 'open' });

  const done = await store.complete('homework-synthetic-3', '2026-01-07T09:00:00.000Z');
  assert.equal(done?.status, 'done');
  assert.equal(done?.completedAt, '2026-01-07T09:00:00.000Z');
});

test('turso homework: the same id cannot be assigned twice', async () => {
  await store.create({ ...base, id: 'homework-synthetic-4', dueAt: '2026-01-12T12:00:00.000Z', status: 'open' });
  await assert.rejects(store.create({ ...base, id: 'homework-synthetic-4', dueAt: '2026-01-12T12:00:00.000Z', status: 'open' }));
});

test('turso homework: the child’s list from the database is nearest-due first', async () => {
  const learnerId = 'learner-synthetic-order';
  await store.create({ ...base, learnerId, id: 'homework-synthetic-5', dueAt: '2026-01-12T12:00:00.000Z', status: 'open' });
  await store.create({ ...base, learnerId, id: 'homework-synthetic-6', dueAt: '2026-01-08T12:00:00.000Z', status: 'open' });

  const list = await learnerHomework(ports(), learnerId);
  const ids = list.map((entry) => entry.id);
  assert.deepEqual(ids.slice(0, 2), ['homework-synthetic-6', 'homework-synthetic-5']);
  assert.equal(list[0]?.position, 1);
});
