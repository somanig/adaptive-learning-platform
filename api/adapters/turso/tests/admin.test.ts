import test from 'node:test';
import assert from 'node:assert/strict';
import type { AdminReleaseRecord, ReviewDecisionRecord } from '../../../admin/ports';
import { TursoAdminStore } from '../admin';
import { FakeSqlClient, executeCount, queryRows } from './fakeSqlClient';

test('users read the identity table and putUser upserts role and enabled', async () => {
  const client = new FakeSqlClient()
    .onQuery(/FROM users u LEFT JOIN account_profiles p/, () =>
      queryRows(
        { id: 'admin-sample', role: 'admin', enabled: 1, created_at: '2026-01-01T00:00:00.000Z' },
        { id: 'student-sample', role: 'student', enabled: 0, created_at: null },
      ))
    .onExecute(/^INSERT INTO users/, () => executeCount(1));
  const store = new TursoAdminStore(client);

  const users = await store.listUsers();
  assert.deepEqual(users, [
    { id: 'admin-sample', role: 'admin', enabled: true, createdAt: '2026-01-01T00:00:00.000Z' },
    { id: 'student-sample', role: 'student', enabled: false, createdAt: '' },
  ]);

  await store.putUser({ id: 'student-sample', role: 'guardian', enabled: true, createdAt: '' });
  assert.deepEqual(client.calls[1]?.params, ['student-sample', 'guardian', 1]);
  assert.equal(client.calls[1]?.sql.includes('student-sample'), false);
});

test('review queue maps stored JSON fields and decisions bind the composite key', async () => {
  const client = new FakeSqlClient()
    .onQuery(/FROM questions WHERE topic_id = \?/, () =>
      queryRows({
        id: 'question-sample',
        topic_id: 'topic-sample',
        purpose: 'guided_practice',
        digest: 'v1',
        ordinal: 0,
        content_review_pass: 2,
        valid: 1,
        public_json: JSON.stringify({
          stem: 'Synthetic public stem.',
          publicationStatus: 'published',
          quarantineStatus: 'none',
          requiresHumanReview: false,
          answerSelfCheckPassed: true,
        }),
        private_json: JSON.stringify({ evaluator: { canonicalAnswer: '42' } }),
        review_json: JSON.stringify({ prompt: 'Synthetic review prompt.' }),
      }))
    .onQuery(/FROM reviews r JOIN questions q/, () =>
      queryRows({
        question_id: 'question-sample',
        topic_id: 'topic-sample',
        dimension: 'mathematics',
        digest: 'v1',
        uid: 'admin-sample',
        decision: 'approve',
        note: 'Synthetic approval.',
        updated_at: '2026-12-31T10:00:00.000Z',
      }))
    .onExecute(/^INSERT INTO reviews/, () => executeCount(1));
  const store = new TursoAdminStore(client);

  const queue = await store.listReviewQueue('topic-sample');
  assert.deepEqual(queue, [{
    id: 'question-sample',
    topicId: 'topic-sample',
    ordinal: 0,
    purpose: 'guided_practice',
    prompt: 'Synthetic review prompt.',
    answer: '42',
    digest: 'v1',
    reviewPass: 2,
    valid: true,
    publicationStatus: 'published',
    quarantineStatus: 'none',
    requiresHumanReview: false,
    answerSelfCheckPassed: true,
  }]);
  assert.deepEqual(client.calls[0]?.params, ['topic-sample']);

  const decisions = await store.listReviewDecisions({ topicId: 'topic-sample' });
  assert.equal(decisions.length, 1);
  assert.equal(decisions[0]?.id, 'question-sample:mathematics:admin-sample');
  assert.equal(decisions[0]?.actorId, 'admin-sample');
  assert.deepEqual(client.calls[1]?.params, ['topic-sample']);

  const record: ReviewDecisionRecord = {
    id: 'question-sample:mathematics:admin-sample',
    itemId: 'question-sample',
    topicId: 'topic-sample',
    dimension: 'mathematics',
    digest: 'v1',
    actorId: 'admin-sample',
    decision: 'approve',
    note: 'Synthetic approval.',
    at: '2026-12-31T10:00:00.000Z',
  };
  assert.equal(await store.saveReviewDecision(record), 'saved');
  const save = client.calls[2];
  assert.ok(save);
  assert.ok(save.sql.includes('ON CONFLICT(question_id, dimension, uid) DO UPDATE SET'));
  assert.deepEqual(save.params, [
    'question-sample', 'mathematics', 'v1', 'admin-sample', 'approve',
    'Synthetic approval.', '2026-12-31T10:00:00.000Z',
  ]);
});

test('releases update the topic state, keep one active release and audit safely', async () => {
  const record: AdminReleaseRecord = {
    id: 'release-sample',
    batchId: 'batch-sample',
    action: 'release',
    topicId: 'topic-sample',
    digest: 'v1',
    actorId: 'admin-sample',
    at: '2026-12-31T11:00:00.000Z',
    note: null,
    itemCount: 3,
    approvedCount: 3,
    active: true,
  };
  const client = new FakeSqlClient()
    .onExecute(/^UPDATE topics SET release_digest = \?/, () => executeCount(1))
    .onExecute(/^INSERT INTO release_audit/, () => executeCount(1))
    .onExecute(/^INSERT INTO audit_log/, () => executeCount(1))
    .onExecute(/^INSERT INTO content_releases/, () => executeCount(1))
    .onExecute(/^INSERT INTO content_release_snapshots/, () => executeCount(1));
  const store = new TursoAdminStore(client);

  assert.equal(await store.commitReleaseBatch(record), 'committed');
  assert.deepEqual(client.calls[0]?.params, ['v1', 'topic-sample']);
  assert.deepEqual(client.calls[1]?.params, ['release-sample', 'admin-sample', 'release', 'topic-sample', 'student', 'v1', 'admin-sample', '2026-12-31T11:00:00.000Z']);
  assert.deepEqual(client.calls[2]?.params, ['audit-sample', 'admin-sample', 'release', 'batch-sample', '2026-12-31T11:00:00.000Z', 3, 3]);
  assert.deepEqual(client.calls[3]?.params, ['release-sample', 'topic-sample', '"["q1","q2"]"', 'admin-sample', '2026-12-31T11:00:00.000Z', 'batch-sample', 'v1', 'release-sample', 1,2,3, 'dashboard']);
  assert.deepEqual(client.calls[4]?.params, ['rrelease-sample', 'batch-sample', 'v1', 'release-sample', 'student', 1]);
});

test('admin data detail aggregates practice summary and student profile', async () => {
  const client = new FakeSqlClient()
    .onQuery(/FROM users WHERE uid = \?/, () =>
      queryRows({
        uid: 'student-sample',
        display_name: 'Student Sample',
        level: 3,
        pathway: 'foundation',
      }))
    .onQuery(/FROM practice_attempts WHERE uid = \?/, () =>
      queryRows([
        { session_id: 'session-1', item_id: 'item-1', correct: 1, created_at: '2026-12-31T09:10:00.000Z' },
        { session_id: 'session-2', item_id: 'item-2', correct: 0, created_at: '2026-12-31T10:00:00.000Z' },
      ]))
    .onQuery(/FROM items WHERE id IN /, () =>
      queryRows({
        id: 'item-1',
        objective_id: 'objective-sample',
      }, {
        id: 'item-2',
        objective_id: 'objective-sample',
      }))
    .onQuery(/FROM objectives WHERE topic_id = \?/, () =>
      queryRows({
        topic_id: 'topic-sample',
        id: 'objective-sample',
        title: 'Objective Sample',
      }))
    .onQuery(/FROM medora_profiles WHERE uid = \?/, () =>
      queryRows({ persona: 'student', full_name: 'Student Sample', age: 12, primary_level: 3, maths_pathway: 'foundation' }));
  const store = new TursoAdminStore(client);
  const detail = await store.getStudent('student-sample');
  assert.deepEqual(detail, {
    student: {
      uid: 'student-sample',
      displayName: 'Student Sample',
      level: 3,
      pathway: 'foundation',
    },
    studentsCount: 1,
    attempts: 2,
    correct: 1,
    incorrect: 1,
    activeDaysLast7: 2,
    objectivesPractised: 1,
    curriculumObjectives: 3,
    activityDaysLast7: 0,
    lastActive: '2026-12-31T10:00:00.000Z',
    points: 0,
    streakDays: 0,
    activityDatesLast7: [],
    recentAttempts: [],
    accuracyByTopic: [],
  });
  assert.equal(client.calls[0]?.params, ['student-sample']);
});
