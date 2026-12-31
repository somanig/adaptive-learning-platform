import assert from 'node:assert/strict';
import test from 'node:test';
import { listReviewDecisions, recordReviewDecision } from '../reviewDecision';
import { adminOne, adminTwo, makeOptions, makeStore } from './helpers';

test('admin review decision records reviewer actor, note, timestamp and digest', async () => {
  const store = makeStore();
  const result = await recordReviewDecision(
    store,
    adminOne,
    {
      topicId: 'topic-a', itemId: 'question-a', dimension: 'mathematics',
      decision: 'approve', note: '  Synthetic approval comment.  ', digest: 'v1',
    },
    makeOptions(),
  );
  assert.equal(result.status, 200);
  assert.equal(result.ok, true);
  assert.equal(result.decision?.actorId, 'admin-1');
  assert.equal(result.decision?.topicId, 'topic-a');
  assert.equal(result.decision?.itemId, 'question-a');
  assert.equal(result.decision?.dimension, 'mathematics');
  assert.equal(result.decision?.decision, 'approve');
  assert.equal(result.decision?.note, 'Synthetic approval comment.');
  assert.equal(result.decision?.digest, 'v1');
  assert.equal(result.decision?.at, '2026-12-31T10:00:00.000Z');

  const stored = await store.listReviewDecisions({ itemId: 'question-a' });
  assert.equal(stored.length, 1);
  assert.equal(stored[0].actorId, 'admin-1');
  assert.equal(stored[0].at, '2026-12-31T10:00:00.000Z');

  const audit = await store.listAudit();
  assert.equal(audit.length, 1);
  assert.equal(audit[0].action, 'review.decision');
  assert.equal(audit[0].actor, 'admin-1');
  assert.equal(audit[0].target, 'question-a');
});

test('changes requested requires a note and unknown decisions are refused', async () => {
  const store = makeStore();
  const missingNote = await recordReviewDecision(
    store,
    adminOne,
    {
      topicId: 'topic-a', itemId: 'question-a', dimension: 'hintSafety',
      decision: 'changes_requested', note: '   ', digest: 'v1',
    },
    makeOptions(),
  );
  assert.equal(missingNote.status, 400);
  assert.equal(missingNote.error, 'A note is required when changes are requested.');

  const badDimension = await recordReviewDecision(
    store,
    adminOne,
    {
      topicId: 'topic-a', itemId: 'question-a', dimension: 'spelling',
      decision: 'approve', note: 'Synthetic.', digest: 'v1',
    },
    makeOptions(),
  );
  assert.equal(badDimension.status, 400);
  assert.equal(badDimension.error, 'Invalid review decision.');

  const badDecision = await recordReviewDecision(
    store,
    adminOne,
    {
      topicId: 'topic-a', itemId: 'question-a', dimension: 'curriculum',
      decision: 'maybe', note: 'Synthetic.', digest: 'v1',
    },
    makeOptions(),
  );
  assert.equal(badDecision.status, 400);
  assert.equal((await store.listReviewDecisions()).length, 0);
  assert.equal((await store.listAudit()).length, 0);
});

test('a stale digest or a missing question is refused with a conflict or 404', async () => {
  const store = makeStore();
  const stale = await recordReviewDecision(
    store,
    adminOne,
    {
      topicId: 'topic-a', itemId: 'question-a', dimension: 'curriculum',
      decision: 'approve', note: 'Synthetic.', digest: 'old-digest',
    },
    makeOptions(),
  );
  assert.equal(stale.status, 409);
  assert.equal(stale.error, 'Review belongs to another reviewer or content changed.');

  const missing = await recordReviewDecision(
    store,
    adminOne,
    {
      topicId: 'topic-a', itemId: 'missing-question', dimension: 'curriculum',
      decision: 'approve', note: 'Synthetic.', digest: 'v1',
    },
    makeOptions(),
  );
  assert.equal(missing.status, 404);
  assert.equal(missing.error, 'Question not found in this topic.');
  assert.equal((await store.listReviewDecisions()).length, 0);
});

test('two admins keep independent decisions and one admin replaces their own', async () => {
  const store = makeStore();
  const first = await recordReviewDecision(
    store,
    adminOne,
    {
      topicId: 'topic-a', itemId: 'question-a', dimension: 'curriculum',
      decision: 'approve', note: 'Synthetic first approval.', digest: 'v1',
    },
    makeOptions('2026-12-31T10:00:00.000Z'),
  );
  assert.equal(first.status, 200);
  const second = await recordReviewDecision(
    store,
    adminTwo,
    {
      topicId: 'topic-a', itemId: 'question-a', dimension: 'curriculum',
      decision: 'approve', note: 'Synthetic second approval.', digest: 'v1',
    },
    makeOptions('2026-12-31T10:05:00.000Z'),
  );
  assert.equal(second.status, 200);
  const decisions = await listReviewDecisions(store, adminOne, 'topic-a');
  assert.equal(decisions.decisions?.length, 2);

  const replaced = await recordReviewDecision(
    store,
    adminOne,
    {
      topicId: 'topic-a', itemId: 'question-a', dimension: 'curriculum',
      decision: 'changes_requested', note: 'Synthetic replacement.', digest: 'v1',
    },
    makeOptions('2026-12-31T10:10:00.000Z'),
  );
  assert.equal(replaced.status, 200);
  const after = await store.listReviewDecisions();
  assert.equal(after.length, 2);
  const own = after.find((entry) => entry.actorId === 'admin-1');
  assert.equal(own?.decision, 'changes_requested');
  assert.equal(own?.at, '2026-12-31T10:10:00.000Z');
  assert.equal((await listReviewDecisions(store, adminOne, 'bad id!')).status, 400);
});
