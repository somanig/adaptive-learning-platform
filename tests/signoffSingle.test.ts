import assert from 'node:assert/strict';
import test from 'node:test';
import { createSignoffHarness, failAuditInserts, seedQuestion, seedTopic } from './signoffHarness';

test('single question sign-off saves the decision and one audit row', async () => {
  const { sqlite, call } = createSignoffHarness();
  try {
    seedTopic(sqlite, 'topic-single');
    seedQuestion(sqlite, 'topic-single', 'q-1', 0);
    const queue = await call('signoff-queue/topic-single', 'reviewer-1');
    assert.equal(queue.status, 200);
    const contentHash = queue.data.questions[0].contentHash as string;

    const saved = await call('signoff/topic-single/q-1', 'reviewer-1', {
      decision: 'approved', comment: 'Synthetic approval.', expectedContentHash: contentHash,
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.data.saved, true);
    assert.equal(saved.data.contentHash, contentHash);
    assert.equal(saved.data.reviewPass, 1);
    assert.equal(saved.data.signoff.reviewer_uid, 'reviewer-1');

    const events = sqlite.prepare(`SELECT question_id,uid,action,details FROM review_events
      WHERE topic_id=? AND action='signoff'`).all('topic-single') as Array<{
        question_id: string; uid: string; action: string; details: string;
      }>;
    assert.equal(events.length, 1);
    const details = JSON.parse(events[0].details) as { decision: string; contentHash: string; reviewPass: number };
    assert.equal(details.decision, 'approved');
    assert.equal(details.contentHash, contentHash);
    assert.equal(details.reviewPass, 1);
  } finally { sqlite.close(); }
});

test('single question sign-off rejects bad input, wrong roles and stale content hashes', async () => {
  const { sqlite, call } = createSignoffHarness();
  try {
    seedTopic(sqlite, 'topic-validate');
    seedQuestion(sqlite, 'topic-validate', 'q-1', 0);
    assert.equal((await call('signoff/topic-validate/q-1', null, {
      decision: 'approved', comment: 'Synthetic approval.',
    })).status, 401);
    assert.equal((await call('signoff/topic-validate/q-1', 'student-1', {
      decision: 'approved', comment: 'Synthetic approval.',
    })).status, 403);
    assert.equal((await call('signoff/topic-validate/q-1', 'reviewer-1', {
      decision: 'maybe', comment: 'Synthetic approval.',
    })).status, 400);
    assert.equal((await call('signoff/topic-validate/q-1', 'reviewer-1', {
      decision: 'approved', comment: '',
    })).status, 400);
    assert.equal((await call('signoff/topic-validate/missing', 'reviewer-1', {
      decision: 'approved', comment: 'Synthetic approval.',
    })).status, 404);
    assert.equal((await call('signoff/topic-validate/q-1', 'reviewer-1', {
      decision: 'approved', comment: 'Synthetic approval.', expectedContentHash: 'stale-hash',
    })).status, 409);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM question_signoffs').get() as { n: number }).n), 0);
  } finally { sqlite.close(); }
});

test('single question sign-off leaves no sign-off row when its audit row cannot be written', async () => {
  const { sqlite, call } = createSignoffHarness();
  try {
    seedTopic(sqlite, 'topic-rollback');
    seedQuestion(sqlite, 'topic-rollback', 'q-1', 0);
    failAuditInserts(sqlite, 'signoff');

    const result = await call('signoff/topic-rollback/q-1', 'reviewer-1', {
      decision: 'approved', comment: 'Synthetic approval.',
    });
    assert.equal(result.status, 503);
    assert.match(result.data.error, /Sign-off could not be saved/);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM question_signoffs').get() as { n: number }).n), 0);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM review_events').get() as { n: number }).n), 0);
  } finally { sqlite.close(); }
});

test('a reviewer can change a decision for the same content pass and each change is audited', async () => {
  const { sqlite, call } = createSignoffHarness();
  try {
    seedTopic(sqlite, 'topic-update');
    seedQuestion(sqlite, 'topic-update', 'q-1', 0);
    assert.equal((await call('signoff/topic-update/q-1', 'reviewer-1', {
      decision: 'approved', comment: 'Synthetic approval.',
    })).status, 200);
    assert.equal((await call('signoff/topic-update/q-1', 'reviewer-1', {
      decision: 'rejected', comment: 'Synthetic rejection after approval.',
    })).status, 200);
    const rows = sqlite.prepare(`SELECT decision FROM question_signoffs WHERE question_id='q-1'`)
      .all() as Array<{ decision: string }>;
    assert.deepEqual(rows.map((row) => row.decision), ['rejected']);
    assert.equal(Number((sqlite.prepare(`SELECT count(*) AS n FROM review_events
      WHERE question_id='q-1' AND action='signoff'`).get() as { n: number }).n), 2);
  } finally { sqlite.close(); }
});
