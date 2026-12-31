import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateTopicReleaseGate } from '../releaseGate';
import { createRelease, listReleases, releaseTopics, withdrawTopics } from '../releases';
import {
  adminOne,
  adminTwo,
  approveEveryDimension,
  makeOptions,
  makeQueueItem,
  makeStore,
  makeTopic,
  reviewer,
  requestChanges,
} from './helpers';

test('release gate refuses one unapproved question and passes a fully approved topic', async () => {
  const store = makeStore({
    topics: [makeTopic('topic-a', { questionCount: 2 })],
    reviewQueue: [
      makeQueueItem('topic-a', 'question-a', 0),
      makeQueueItem('topic-a', 'question-b', 1),
    ],
  });
  await approveEveryDimension(store, 'topic-a', 'question-a', 'v1');
  const blocked = await evaluateTopicReleaseGate(store, 'topic-a');
  assert.equal(blocked.canRelease, false);
  assert.ok(blocked.reasons.some((reason) =>
    reason.includes('question-b') && reason.includes('needs 2 independent approvals')));
  assert.equal(blocked.approvedCount, 1);
  assert.equal(blocked.questionCount, 2);

  const blockedRelease = await releaseTopics(store, ['topic-a'], adminOne, makeOptions());
  assert.equal(blockedRelease.status, 409);
  assert.equal(blockedRelease.ok, false);
  assert.equal(blockedRelease.refused[0].topicId, 'topic-a');
  assert.equal((await store.listReleases()).length, 0);
  assert.equal(
    (await store.listAudit()).filter((line) => line.action === 'release').length,
    0,
  );

  await approveEveryDimension(store, 'topic-a', 'question-b', 'v1');
  const ready = await evaluateTopicReleaseGate(store, 'topic-a');
  assert.equal(ready.canRelease, true);
  assert.deepEqual(ready.reasons, []);
  assert.equal(ready.approvedCount, 2);
  assert.equal(ready.digest, 'v1');

  assert.equal((await createRelease(store, 'topic-a', reviewer, makeOptions())).status, 403);
  const released = await createRelease(store, 'topic-a', adminOne, makeOptions());
  assert.equal(released.status, 200);
  assert.equal(released.release?.action, 'release');
  assert.equal(released.release?.actorId, 'admin-1');
  assert.equal(released.release?.at, '2026-12-31T10:00:00.000Z');
  assert.equal(released.release?.topicId, 'topic-a');
  assert.equal(released.release?.digest, 'v1');
  assert.equal(released.release?.itemCount, 2);
  assert.equal(released.release?.approvedCount, 2);

  const topic = await evaluateTopicReleaseGate(store, 'topic-a');
  assert.equal(topic.released, true);
  const releaseAudit = (await store.listAudit()).find((line) => line.action === 'release');
  assert.equal(releaseAudit?.actor, 'admin-1');
  assert.equal(releaseAudit?.target, 'topic-a');
  assert.equal(releaseAudit?.at, '2026-12-31T10:00:00.000Z');

  const listed = await listReleases(store, adminOne, 'topic-a');
  assert.equal(listed.status, 200);
  assert.equal(listed.releases?.length, 1);
  assert.equal(listed.releases?.[0].actorId, 'admin-1');
});

test('a change request blocks release until the item is approved again', async () => {
  const store = makeStore();
  await approveEveryDimension(store, 'topic-a', 'question-a', 'v1');
  await requestChanges(store, adminTwo, 'topic-a', 'question-a', 'v1');
  const blocked = await evaluateTopicReleaseGate(store, 'topic-a');
  assert.equal(blocked.canRelease, false);
  assert.ok(blocked.reasons.some((reason) => reason.includes('change request')));
  assert.equal((await releaseTopics(store, ['topic-a'], adminOne, makeOptions())).status, 409);

  await approveEveryDimension(store, 'topic-a', 'question-a', 'v1');
  const ready = await evaluateTopicReleaseGate(store, 'topic-a');
  assert.equal(ready.canRelease, true);
});

test('batch release refuses every topic when one topic fails the gate', async () => {
  const store = makeStore({
    topics: [
      makeTopic('topic-ready'),
      makeTopic('topic-blocked'),
    ],
    reviewQueue: [
      makeQueueItem('topic-ready', 'question-ready', 0),
      makeQueueItem('topic-blocked', 'question-blocked', 0),
    ],
  });
  await approveEveryDimension(store, 'topic-ready', 'question-ready', 'v1');

  const result = await releaseTopics(
    store,
    ['topic-ready', 'topic-blocked'],
    adminOne,
    makeOptions(),
  );
  assert.equal(result.status, 409);
  assert.equal(result.ok, false);
  assert.equal(result.refused.length, 1);
  assert.equal(result.refused[0].topicId, 'topic-blocked');
  assert.ok(result.refused[0].reasons.some((reason) => reason.includes('question-blocked')));
  assert.equal((await store.listReleases()).length, 0);
  assert.equal(
    (await store.listAudit()).filter((line) => line.action === 'release').length,
    0,
  );

  const second = await releaseTopics(store, ['topic-ready'], adminOne, makeOptions());
  assert.equal(second.status, 200);
  assert.equal(second.released.length, 1);
  assert.equal((await store.listReleases()).length, 1);
  assert.equal(
    (await store.listAudit()).filter((line) => line.action === 'release').length,
    1,
  );
});

test('content changed after approval refuses release until new approvals arrive', async () => {
  const store = makeStore();
  await approveEveryDimension(store, 'topic-a', 'question-a', 'v1');
  assert.equal((await evaluateTopicReleaseGate(store, 'topic-a')).canRelease, true);

  store.putTopic(makeTopic('topic-a', { digest: 'v2' }));
  store.putReviewQueueItem(makeQueueItem('topic-a', 'question-a', 0, {
    digest: 'v2',
    reviewPass: 2,
    prompt: 'Synthetic edited text after approval.',
  }));
  const gate = await evaluateTopicReleaseGate(store, 'topic-a');
  assert.equal(gate.canRelease, false);
  assert.ok(gate.reasons.some((reason) => reason.includes('needs 2 independent approvals')));
  assert.equal((await releaseTopics(store, ['topic-a'], adminOne, makeOptions())).status, 409);
  assert.equal((await store.listReleases()).length, 0);

  await approveEveryDimension(store, 'topic-a', 'question-a', 'v2');
  const reapproved = await evaluateTopicReleaseGate(store, 'topic-a');
  assert.equal(reapproved.canRelease, true);
  assert.equal(reapproved.digest, 'v2');
});

test('withdraw needs a reason, audits the actor and time, and clears the release', async () => {
  const store = makeStore();
  await approveEveryDimension(store, 'topic-a', 'question-a', 'v1');
  const notReleased = await withdrawTopics(
    store, ['topic-a'], adminOne, 'Synthetic withdrawal reason.', makeOptions(),
  );
  assert.equal(notReleased.status, 409);
  assert.equal(notReleased.refused[0].topicId, 'topic-a');

  await releaseTopics(store, ['topic-a'], adminOne, makeOptions('2026-12-31T10:00:00.000Z'));
  const noReason = await withdrawTopics(store, ['topic-a'], adminOne, '   ', makeOptions());
  assert.equal(noReason.status, 400);

  const withdrawn = await withdrawTopics(
    store,
    ['topic-a'],
    adminTwo,
    'Synthetic withdrawal reason.',
    makeOptions('2026-12-31T11:00:00.000Z'),
  );
  assert.equal(withdrawn.status, 200);
  assert.deepEqual(withdrawn.withdrawn, ['topic-a']);
  const gate = await evaluateTopicReleaseGate(store, 'topic-a');
  assert.equal(gate.released, false);

  const records = await store.listReleases('topic-a');
  assert.equal(records.length, 2);
  const withdrawRecord = records.find((record) => record.action === 'withdraw');
  assert.equal(withdrawRecord?.actorId, 'admin-2');
  assert.equal(withdrawRecord?.at, '2026-12-31T11:00:00.000Z');
  assert.equal(withdrawRecord?.note, 'Synthetic withdrawal reason.');
  assert.equal(withdrawRecord?.active, false);
  const activeReleases = records.filter((record) => record.active);
  assert.equal(activeReleases.length, 0);

  const withdrawAudit = (await store.listAudit()).find((line) => line.action === 'withdraw');
  assert.equal(withdrawAudit?.actor, 'admin-2');
  assert.equal(withdrawAudit?.target, 'topic-a');
  assert.equal(withdrawAudit?.at, '2026-12-31T11:00:00.000Z');
});

test('release actions validate topic list and topic existence', async () => {
  const store = makeStore();
  assert.equal((await createRelease(store, 'bad id!', adminOne)).status, 400);
  const missing = await createRelease(store, 'missing-topic', adminOne);
  assert.equal(missing.status, 409);
  assert.ok(missing.error?.includes('was not found'));
  const empty = await releaseTopics(store, [], adminOne);
  assert.equal(empty.status, 400);
  const tooMany = await releaseTopics(
    store,
    Array.from({ length: 51 }, (_, index) => `topic-${index + 1}`),
    adminOne,
  );
  assert.equal(tooMany.status, 400);
  const listed = await listReleases(store, adminOne, 'bad id!');
  assert.equal(listed.status, 400);
});
