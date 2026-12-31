import assert from 'node:assert/strict';
import test from 'node:test';
import { getReviewQueueView } from '../reviewQueue';
import { recordReviewDecision } from '../reviewDecision';
import {
  adminOne,
  adminTwo,
  makeOptions,
  makeQueueItem,
  makeStore,
  makeTopic,
} from './helpers';

test('admin review queue shows text, answer, topic, dimensions, checks and decisions', async () => {
  const store = makeStore();
  const result = await getReviewQueueView(store, adminOne, 'topic-a');
  assert.equal(result.status, 200);
  assert.equal(result.topic?.id, 'topic-a');
  assert.equal(result.topic?.title, 'Synthetic topic topic-a');
  assert.equal(result.topic?.released, false);
  assert.equal(result.questions?.length, 1);
  const question = result.questions![0];
  assert.equal(question.prompt, 'Synthetic: what is 6 x 7 for question-a?');
  assert.equal(question.answer, '42');
  assert.deepEqual(question.dimensions, ['curriculum', 'mathematics', 'hintSafety']);
  assert.ok(question.checks.some((check) => check.code === 'valid_answer' && check.passed));
  assert.ok(question.checks.some((check) => check.code === 'publication_status' && check.passed));
  assert.deepEqual(question.decisions, []);
  assert.equal(question.ready, false);
  assert.deepEqual(result.summary, { total: 1, approved: 0, blocked: 0, missing: 1 });
});

test('review queue reports checks that fail and recorded decisions', async () => {
  const store = makeStore({
    reviewQueue: [
      makeQueueItem('topic-a', 'question-a', 0, {
        quarantineStatus: 'quarantined',
        requiresHumanReview: true,
        answerSelfCheckPassed: false,
      }),
    ],
  });
  const view = await getReviewQueueView(store, adminOne, 'topic-a');
  assert.equal(view.status, 200);
  const question = view.questions![0];
  assert.equal(question.checks.find((check) => check.code === 'quarantine_clear')?.passed, false);
  assert.equal(question.checks.find((check) => check.code === 'human_review_clear')?.passed, false);
  assert.equal(question.checks.find((check) => check.code === 'valid_answer')?.passed, false);

  const saved = await recordReviewDecision(
    store,
    adminOne,
    {
      topicId: 'topic-a', itemId: 'question-a', dimension: 'curriculum',
      decision: 'approve', note: 'Synthetic approval.', digest: 'v1',
    },
    makeOptions(),
  );
  assert.equal(saved.status, 200);
  const after = await getReviewQueueView(store, adminOne, 'topic-a');
  assert.equal(after.questions![0].decisions.length, 1);
  assert.deepEqual(after.questions![0].approvalsByDimension.curriculum, ['admin-1']);
  assert.equal(after.summary?.missing, 1);
});

test('review queue counts ready and blocked questions for a topic', async () => {
  const store = makeStore({
    topics: [makeTopic('topic-a', { questionCount: 2 })],
    reviewQueue: [
      makeQueueItem('topic-a', 'question-a', 0),
      makeQueueItem('topic-a', 'question-b', 1),
    ],
  });
  const view = await getReviewQueueView(store, adminOne, 'topic-a');
  assert.equal(view.questions?.length, 2);
  assert.equal(view.questions?.[0].ordinal, 0);
  assert.equal(view.questions?.[1].ordinal, 1);

  await recordReviewDecision(
    store,
    adminTwo,
    {
      topicId: 'topic-a', itemId: 'question-b', dimension: 'hintSafety',
      decision: 'changes_requested', note: 'Synthetic change.', digest: 'v1',
    },
    makeOptions(),
  );
  const after = await getReviewQueueView(store, adminOne, 'topic-a');
  assert.equal(after.summary?.blocked, 1);
  assert.equal(after.questions![1].ready, false);
});

test('review queue validates the topic identifier and refuses missing topics', async () => {
  const store = makeStore();
  assert.equal((await getReviewQueueView(store, adminOne, 'bad id!')).status, 400);
  assert.equal((await getReviewQueueView(store, adminOne, 'missing-topic')).status, 404);
});
