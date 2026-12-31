import assert from 'node:assert/strict';
import test from 'node:test';
import { getAdminDashboard } from '../dashboard';
import { MemoryDashboardSource } from '../memory';
import {
  adminOne,
  guardian,
  makeStore,
  makeUser,
  reviewer,
  student,
} from './helpers';

function seedUsers() {
  const users = [];
  for (let index = 1; index <= 7; index += 1) {
    users.push(makeUser(`synthetic-student-${index}`, 'student'));
  }
  users.push(makeUser('synthetic-student-8', 'student', false));
  users.push(makeUser('synthetic-admin-1', 'admin'));
  users.push(makeUser('synthetic-reviewer-1', 'reviewer'));
  users.push(makeUser('synthetic-guardian-1', 'guardian'));
  return users;
}

test('dashboard counts match the seeded users and activity rows', async () => {
  const store = makeStore({ users: seedUsers() });
  const source = new MemoryDashboardSource({
    now: '2026-12-31T12:00:00.000Z',
    curriculumObjectives: 288,
    rows: [
      { topicId: 'objective-1', outcome: 'correct', at: '2026-12-31T09:00:00.000Z' },
      { topicId: 'objective-2', outcome: 'correct', at: '2026-12-31T10:00:00.000Z' },
      { topicId: 'objective-1', outcome: 'incorrect', at: '2026-12-30T10:00:00.000Z' },
      { topicId: 'objective-3', outcome: 'correct', at: '2026-12-29T10:00:00.000Z' },
      { topicId: 'objective-2', outcome: 'incorrect', at: '2020-01-01T10:00:00.000Z' },
    ],
  });
  const result = await getAdminDashboard(store, source, adminOne);
  assert.equal(result.status, 200);
  assert.equal(result.ok, true);
  assert.deepEqual(result.counts, {
    students: 7,
    enabledUsers: 10,
    attempts: 5,
    correct: 3,
    incorrect: 2,
    activeDaysLast7: 3,
    objectivesPractised: 3,
    curriculumObjectives: 288,
  });
});

test('dashboard returns honest zero counts for an empty database', async () => {
  const store = makeStore({ users: [] });
  const source = new MemoryDashboardSource();
  const result = await getAdminDashboard(store, source, adminOne);
  assert.deepEqual(result.counts, {
    students: 0,
    enabledUsers: 0,
    attempts: 0,
    correct: 0,
    incorrect: 0,
    activeDaysLast7: 0,
    objectivesPractised: 0,
    curriculumObjectives: 0,
  });
});

test('dashboard refuses non-admin callers', async () => {
  const store = makeStore();
  const source = new MemoryDashboardSource();
  for (const actor of [student, guardian, reviewer]) {
    const result = await getAdminDashboard(store, source, actor);
    assert.equal(result.status, 403);
    assert.equal(result.error, 'Administrator access required.');
    assert.equal(result.counts, undefined);
  }
});
