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
    .onQuery(/FROM release_audit a LEFT JOIN topics t/, () =>
      queryRows({
        id: 'release-sample',
        batch_id: 'batch-sample',
        action: 'release',
        topic_id: 'topic-sample',
        digest: 'v1',
        actor_uid: 'admin-sample',
        acted_at: '2026-12-31T11:00:00.000Z',
        note: null,
        details_json: JSON.stringify({ questionCount: 3, approvedCount: 3 }),
        release_digest: 'v1',
      }))
    .onQuery(/FROM audit_log ORDER BY at DESC/, () => queryRows());
  const store = new TursoAdminStore(client);

  await store.commitReleases([record], [{
    id: 'audit-sample',
    actor: 'admin-sample',
    action: 'release',
    target: 'topic-sample',
    at: '2026-12-31T11:00:00.000Z',
  }]);

  assert.deepEqual(client.calls[0]?.params, ['v1', 'admin-sample', '2026-12-31T11:00:00.000Z', 'topic-sample']);
  const auditInsert = client.calls[1];
  assert.ok(auditInsert);
  assert.ok(auditInsert.sql.startsWith('INSERT INTO release_audit'));
  assert.deepEqual(auditInsert.params, [
    'release-sample', 'batch-sample', 'release', 'topic-sample', 'v1', 'admin-sample',
    '2026-12-31T11:00:00.000Z', null, JSON.stringify({ questionCount: 3, approvedCount: 3 }),
  ]);
  const sharedAudit = client.calls[2];
  assert.ok(sharedAudit);
  assert.equal(sharedAudit.sql, 'INSERT INTO audit_log (id, actor, action, target, at) VALUES (?, ?, ?, ?, ?)');
  assert.deepEqual(sharedAudit.params, [
    'audit-sample', 'admin-sample', 'release', 'topic-sample', '2026-12-31T11:00:00.000Z',
  ]);

  const releases = await store.listReleases('topic-sample');
  assert.equal(releases.length, 1);
  assert.equal(releases[0]?.active, true);
  assert.equal(releases[0]?.itemCount, 3);
  assert.equal(releases[0]?.approvedCount, 3);
  assert.deepEqual(client.calls[3]?.params, ['topic-sample']);

  const auditLines = await store.listAudit(5);
  assert.equal(auditLines.length, 0);
  assert.deepEqual(client.calls[4]?.params, [5]);
});
