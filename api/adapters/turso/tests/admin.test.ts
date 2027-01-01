import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { AdminReleaseRecord, AuditLine, ReviewDecisionRecord, ReviewQueueItem } from '../../../admin/ports';
import { TursoAdminStore } from '../admin';
import { openTestDatabase, type TestDatabase } from './tursoTestDb';

let db: TestDatabase;
let store: TursoAdminStore;

before(async () => {
  db = await openTestDatabase();
  store = new TursoAdminStore(db.sql);
});

after(() => db.close());

const queueItem: ReviewQueueItem = {
  id: 'question-synthetic-1',
  topicId: 'topic-synthetic-1',
  ordinal: 1,
  purpose: 'guided',
  prompt: 'What is 2 + 3?',
  answer: '5',
  digest: 'digest-synthetic-1',
  reviewPass: 1,
  valid: true,
  publicationStatus: 'approved',
  quarantineStatus: 'none',
  requiresHumanReview: false,
  answerSelfCheckPassed: true,
};

async function seedTopic(): Promise<void> {
  await db.sql.execute(
    `INSERT INTO admin_topics (id, title, pathway, digest, question_count) VALUES (?, ?, ?, ?, ?)`,
    ['topic-synthetic-1', 'Synthetic topic', 'standard', 'digest-synthetic-1', 1],
  );
  await db.sql.execute(
    `INSERT INTO admin_review_queue_items
       (id, topic_id, ordinal, purpose, prompt, answer, digest, review_pass, valid,
        publication_status, quarantine_status, requires_human_review, answer_self_check_passed)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [queueItem.id, queueItem.topicId, queueItem.ordinal, queueItem.purpose, queueItem.prompt,
      queueItem.answer, queueItem.digest, queueItem.reviewPass, queueItem.valid ? 1 : 0,
      queueItem.publicationStatus, queueItem.quarantineStatus,
      queueItem.requiresHumanReview ? 1 : 0, queueItem.answerSelfCheckPassed ? 1 : 0],
  );
}

test('users and topics round-trip through the admin tables', async () => {
  await store.putUser({ id: 'user-synthetic-1', role: 'admin', enabled: true, createdAt: '2026-12-31T09:00:00.000Z' });
  await store.putUser({ id: 'user-synthetic-2', role: 'student', enabled: false, createdAt: '2026-12-31T09:01:00.000Z' });
  assert.equal((await store.listUsers()).length, 2);
  assert.deepEqual(await store.getUser('user-synthetic-2'), {
    id: 'user-synthetic-2', role: 'student', enabled: false, createdAt: '2026-12-31T09:01:00.000Z',
  });
  await store.putUser({ id: 'user-synthetic-2', role: 'guardian', enabled: true, createdAt: '2026-12-31T09:01:00.000Z' });
  assert.equal((await store.getUser('user-synthetic-2'))?.role, 'guardian');
  assert.equal(await store.getUser('user-missing'), null);

  await seedTopic();
  assert.deepEqual(await store.getTopic('topic-synthetic-1'), {
    id: 'topic-synthetic-1', title: 'Synthetic topic', pathway: 'standard',
    digest: 'digest-synthetic-1', questionCount: 1,
  });
  assert.equal((await store.listTopics()).length, 1);
  assert.equal(await store.getTopic('topic-missing'), null);
  assert.deepEqual(await store.listReviewQueue('topic-synthetic-1'), [queueItem]);
  assert.deepEqual(await store.listReviewQueue('topic-other'), []);
});

test('review decisions replace the same reviewer decision and filter by item or topic', async () => {
  const first: ReviewDecisionRecord = {
    id: 'decision-synthetic-1',
    itemId: 'question-synthetic-1',
    topicId: 'topic-synthetic-1',
    dimension: 'mathematics',
    digest: 'digest-synthetic-1',
    actorId: 'reviewer-synthetic-1',
    decision: 'changes_requested',
    note: 'Check the answer.',
    at: '2026-12-31T10:00:00.000Z',
  };
  assert.equal(await store.saveReviewDecision(first), 'saved');
  const second: ReviewDecisionRecord = { ...first, id: 'decision-synthetic-2', decision: 'approve', note: 'Fixed.', at: '2026-12-31T10:05:00.000Z' };
  await store.saveReviewDecision(second);
  const all = await store.listReviewDecisions();
  assert.deepEqual(all, [second]);
  assert.deepEqual(await store.listReviewDecisions({ itemId: 'question-synthetic-1' }), [second]);
  assert.deepEqual(await store.listReviewDecisions({ topicId: 'topic-other' }), []);
});

test('commitReleases deactivates the old record, appends audit lines and reads newest first', async () => {
  const release: AdminReleaseRecord = {
    id: 'release-synthetic-1',
    batchId: 'batch-synthetic-1',
    action: 'release',
    topicId: 'topic-synthetic-1',
    digest: 'digest-synthetic-1',
    actorId: 'admin-synthetic-1',
    at: '2026-12-31T11:00:00.000Z',
    note: null,
    itemCount: 1,
    approvedCount: 1,
    active: true,
  };
  const auditOne: AuditLine = {
    id: 'audit-synthetic-1', actor: 'admin-synthetic-1', action: 'release',
    target: 'topic-synthetic-1', at: '2026-12-31T11:00:00.000Z',
  };
  await store.commitReleases([release], [auditOne]);

  const withdraw: AdminReleaseRecord = {
    ...release,
    id: 'release-synthetic-2',
    batchId: 'batch-synthetic-2',
    action: 'withdraw',
    at: '2026-12-31T12:00:00.000Z',
    note: 'Withdrawn for review.',
    active: false,
  };
  const auditTwo: AuditLine = {
    id: 'audit-synthetic-2', actor: 'admin-synthetic-1', action: 'withdraw',
    target: 'topic-synthetic-1', at: '2026-12-31T12:00:00.000Z',
  };
  await store.commitReleases([withdraw], [auditTwo]);

  const releases = await store.listReleases('topic-synthetic-1');
  assert.equal(releases.length, 2);
  assert.equal(releases[0]?.id, 'release-synthetic-1');
  assert.equal(releases[0]?.active, false);
  assert.equal(releases[1]?.id, 'release-synthetic-2');
  assert.equal(releases[1]?.note, 'Withdrawn for review.');
  assert.deepEqual(await store.listReleases('topic-other'), []);

  await store.appendAudit({
    id: 'audit-synthetic-3', actor: 'admin-synthetic-1', action: 'user.role_changed',
    target: 'user-synthetic-1', at: '2026-12-31T13:00:00.000Z',
  });
  const audit = await store.listAudit(2);
  assert.deepEqual(audit.map((line) => line.id), ['audit-synthetic-3', 'audit-synthetic-2']);
  assert.equal((await store.listAudit()).length, 3);
});
