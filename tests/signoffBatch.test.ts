import assert from 'node:assert/strict';
import test from 'node:test';
import { createSignoffHarness, failAuditInserts, seedQuestion, seedTopic } from './signoffHarness';

test('batch sign-off approves every passing question, skips failing ones and audits each approval', async () => {
  const { sqlite, call } = createSignoffHarness();
  try {
    seedTopic(sqlite, 'topic-batch');
    seedQuestion(sqlite, 'topic-batch', 'q-pass-1', 0);
    seedQuestion(sqlite, 'topic-batch', 'q-pass-2', 1);
    seedQuestion(sqlite, 'topic-batch', 'q-fail', 2, { publicationStatus: 'unpublished_draft' });

    const result = await call('signoff-batch/topic-batch', 'reviewer-1', { comment: 'Synthetic batch approval.' });
    assert.equal(result.status, 200);
    assert.equal(result.data.approved, 2);
    assert.equal(result.data.skipped, 1);

    const signoffs = sqlite.prepare(`SELECT question_id,decision,comment,reviewer_uid,review_pass
      FROM question_signoffs WHERE topic_id=? ORDER BY question_id`).all('topic-batch') as Array<{
        question_id: string; decision: string; comment: string; reviewer_uid: string; review_pass: number;
      }>;
    assert.deepEqual(signoffs.map((row) => row.question_id), ['q-pass-1', 'q-pass-2']);
    assert.ok(signoffs.every((row) => row.decision === 'approved'));
    assert.ok(signoffs.every((row) => row.reviewer_uid === 'reviewer-1'));
    assert.ok(signoffs.every((row) => row.comment === 'Synthetic batch approval.'));
    assert.ok(signoffs.every((row) => row.review_pass === 1));

    const events = sqlite.prepare(`SELECT question_id,uid,action,details FROM review_events
      WHERE topic_id=? AND action='signoff' ORDER BY question_id`).all('topic-batch') as Array<{
        question_id: string; uid: string; action: string; details: string;
      }>;
    assert.equal(events.length, 2, 'one audit row per approved question');
    assert.deepEqual(events.map((row) => row.question_id), ['q-pass-1', 'q-pass-2']);
    const parsed = events.map((row) => JSON.parse(row.details) as {
      batch?: boolean; decision?: string; batchId?: string; reviewPass?: number;
    });
    assert.ok(parsed.every((details) => details.batch === true && details.decision === 'approved'));
    assert.ok(parsed.every((details) => typeof details.batchId === 'string' && details.batchId.length > 0));
    assert.equal(new Set(parsed.map((details) => details.batchId)).size, 1);
    assert.ok(events.every((row) => row.uid === 'reviewer-1'));
  } finally { sqlite.close(); }
});

test('batch sign-off route requires a signed-in reviewer or admin and a short comment', async () => {
  const { sqlite, call } = createSignoffHarness();
  try {
    seedTopic(sqlite, 'topic-role');
    seedQuestion(sqlite, 'topic-role', 'q-1', 0);
    assert.equal((await call('signoff-batch/topic-role', null, { comment: 'Synthetic comment.' })).status, 401);
    assert.equal((await call('signoff-batch/topic-role', 'student-1', { comment: 'Synthetic comment.' })).status, 403);
    assert.equal((await call('signoff-batch/topic-role', 'reviewer-1', { comment: '   ' })).status, 400);
    assert.equal((await call('signoff-batch/topic-role', 'reviewer-1', {})).status, 400);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM question_signoffs').get() as { n: number }).n), 0);

    const admin = await call('signoff-batch/topic-role', 'admin-1', { comment: 'Synthetic admin batch.' });
    assert.equal(admin.status, 200);
    assert.equal(admin.data.approved, 1);
    assert.equal((await call('signoff-batch/missing-topic', 'reviewer-1', { comment: 'Synthetic comment.' })).status, 404);
  } finally { sqlite.close(); }
});

test('batch sign-off leaves no partial rows when any write in the batch fails', async () => {
  const { sqlite, call } = createSignoffHarness();
  try {
    seedTopic(sqlite, 'topic-atomic');
    for (let i = 0; i < 5; i += 1) seedQuestion(sqlite, 'topic-atomic', 'q-' + i, i);
    failAuditInserts(sqlite, 'signoff');

    const result = await call('signoff-batch/topic-atomic', 'reviewer-1', { comment: 'Synthetic batch approval.' });
    assert.equal(result.status, 503);
    assert.equal(result.data.error, 'Batch sign-off could not be saved.');
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM question_signoffs').get() as { n: number }).n), 0,
      'no sign-off row may survive a failed batch');
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM review_events').get() as { n: number }).n), 0);
  } finally { sqlite.close(); }
});

test('batch sign-off writes a whole large topic in one transaction with one audit row per question', async () => {
  const { sqlite, call } = createSignoffHarness();
  try {
    seedTopic(sqlite, 'topic-large');
    for (let i = 0; i < 120; i += 1) seedQuestion(sqlite, 'topic-large', 'q-' + i, i);

    const result = await call('signoff-batch/topic-large', 'reviewer-1', { comment: 'Synthetic large batch.' });
    assert.equal(result.status, 200);
    assert.equal(result.data.approved, 120);
    assert.equal(result.data.skipped, 0);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM question_signoffs WHERE topic_id=?')
      .get('topic-large') as { n: number }).n), 120);
    const events = sqlite.prepare(`SELECT details FROM review_events WHERE topic_id=? AND action='signoff'`)
      .all('topic-large') as Array<{ details: string }>;
    assert.equal(events.length, 120);
    const batchIds = new Set(events.map((row) => (JSON.parse(row.details) as { batchId: string }).batchId));
    assert.equal(batchIds.size, 1);
  } finally { sqlite.close(); }
});

test('batch sign-off skips questions already approved for the current content pass', async () => {
  const { sqlite, call } = createSignoffHarness();
  try {
    seedTopic(sqlite, 'topic-repeat');
    seedQuestion(sqlite, 'topic-repeat', 'q-1', 0);
    seedQuestion(sqlite, 'topic-repeat', 'q-2', 1);
    assert.equal((await call('signoff/topic-repeat/q-1', 'reviewer-1', {
      decision: 'approved', comment: 'Synthetic single approval.',
    })).status, 200);

    const result = await call('signoff-batch/topic-repeat', 'reviewer-1', { comment: 'Synthetic batch approval.' });
    assert.equal(result.status, 200);
    assert.equal(result.data.approved, 1);
    assert.equal(result.data.skipped, 1);
    const events = sqlite.prepare(`SELECT question_id FROM review_events WHERE topic_id=? AND action='signoff'
      ORDER BY question_id`).all('topic-repeat') as Array<{ question_id: string }>;
    assert.deepEqual(events.map((row) => row.question_id), ['q-1', 'q-2']);
  } finally { sqlite.close(); }
});
