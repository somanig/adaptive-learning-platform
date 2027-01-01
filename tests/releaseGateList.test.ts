import assert from 'node:assert/strict';
import test from 'node:test';
import { createSignoffHarness, seedQuestion, seedTopic } from './signoffHarness';

test('release-gates lists blockers for unsigned topics without loading or evaluating every question', async () => {
  const { sqlite, queries, call } = createSignoffHarness();
  try {
    seedTopic(sqlite, 'topic-unsigned');
    for (let i = 0; i < 60; i += 1) seedQuestion(sqlite, 'topic-unsigned', 'q-' + i, i);
    queries.length = 0;

    const result = await call('release-gates', 'admin-1');
    assert.equal(result.status, 200);
    const summary = result.data.topics.find((topic: any) => topic.id === 'topic-unsigned');
    assert.ok(summary);
    assert.equal(summary.questionCount, 60);
    assert.equal(summary.gate.canRelease, false);
    assert.equal(summary.gate.reasons.length, 1, 'unsigned blockers are grouped, not one entry per question');
    assert.match(summary.gate.reasons[0], /^60 question\(s\) in topic "topic-unsigned" have no sign-off/);

    const questionQueries = queries.filter((sql) => /FROM questions/i.test(sql));
    assert.equal(questionQueries.length, 1, 'only one aggregate question query runs for the whole list');
    assert.match(questionQueries[0], /GROUP BY q\.topic_id/);
    assert.doesNotMatch(questionQueries[0], /private_json/i);
  } finally { sqlite.close(); }
});

test('release-gates keeps the full gate result for a fully signed topic', async () => {
  const { sqlite, call } = createSignoffHarness();
  try {
    seedTopic(sqlite, 'topic-ready');
    seedQuestion(sqlite, 'topic-ready', 'q-1', 0);
    seedQuestion(sqlite, 'topic-ready', 'q-2', 1);
    for (const id of ['q-1', 'q-2']) {
      assert.equal((await call('signoff/topic-ready/' + id, 'reviewer-1', {
        decision: 'approved', comment: 'Synthetic approval.',
      })).status, 200);
    }

    const result = await call('release-gates', 'admin-1');
    assert.equal(result.status, 200);
    const summary = result.data.topics.find((topic: any) => topic.id === 'topic-ready');
    assert.equal(summary.gate.canRelease, true);
    assert.deepEqual(summary.gate.reasons, []);
    assert.equal(summary.gate.approvedCount, 2);
  } finally { sqlite.close(); }
});

test('release-gates reports rejected sign-offs, digest mismatches, invalid rows and malformed JSON safely', async () => {
  const { sqlite, call } = createSignoffHarness();
  try {
    seedTopic(sqlite, 'topic-rejected');
    seedQuestion(sqlite, 'topic-rejected', 'q-r', 0);
    seedTopic(sqlite, 'topic-digest');
    seedQuestion(sqlite, 'topic-digest', 'q-d', 0, { digest: 'older-digest' });
    seedTopic(sqlite, 'topic-invalid');
    seedQuestion(sqlite, 'topic-invalid', 'q-i', 0, { valid: 0 });
    seedTopic(sqlite, 'topic-broken-json');
    seedQuestion(sqlite, 'topic-broken-json', 'q-j', 0, { publicJsonOverride: '{not json' });
    await call('signoff/topic-rejected/q-r', 'reviewer-1', {
      decision: 'rejected', comment: 'Synthetic rejection.',
    });

    const result = await call('release-gates', 'admin-1');
    assert.equal(result.status, 200);
    const byId = new Map<string, any>(result.data.topics.map((topic: any) => [topic.id, topic]));
    assert.match(byId.get('topic-rejected').gate.reasons.join(' '), /not approved by a reviewer/);
    assert.match(byId.get('topic-digest').gate.reasons.join(' '), /content digest/);
    assert.match(byId.get('topic-invalid').gate.reasons.join(' '), /failed stored validation/);
    const broken = byId.get('topic-broken-json');
    assert.equal(broken.gate.canRelease, false);
    assert.ok(broken.gate.reasons.length > 0);
  } finally { sqlite.close(); }
});

test('release-gates still requires a reviewer or admin role', async () => {
  const { call } = createSignoffHarness();
  assert.equal((await call('release-gates', 'student-1')).status, 403);
  assert.equal((await call('release-gates', null)).status, 401);
});
