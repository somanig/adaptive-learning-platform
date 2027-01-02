import assert from 'node:assert/strict';
import test from 'node:test';
import {
  listFeedbackInbox,
  listMyFeedback,
  replyToFeedback,
  submitFeedback,
  type SubmitFeedbackInput,
} from '../feedback';
import { MemoryFeedbackStore } from '../memory';
import {
  adminOne,
  baseUsers,
  guardian,
  makeOptions,
  makeUser,
  missingActor,
  reviewer,
  student,
  unknownRole,
} from './helpers';

const DISABLED_ADMIN = { id: 'admin-3', role: 'admin' };

// One counter and one movable clock for a test that saves several entries.
function feedbackClock(start = '2026-12-01T09:00:00.000Z') {
  let counter = 0;
  let current = start;
  return {
    at(iso: string): void {
      current = iso;
    },
    options: () => ({ now: () => new Date(current), createId: () => `fb-${++counter}` }),
  };
}

function makeStore(): MemoryFeedbackStore {
  return new MemoryFeedbackStore([...baseUsers(), makeUser('admin-3', 'admin', false)]);
}

function laterOptions(start: string) {
  return makeOptions(start);
}

test('feedback: a signed-in student sends feedback that starts as new', async () => {
  const store = makeStore();
  const result = await submitFeedback(
    store,
    student,
    { kind: 'idea', message: 'A bigger number line would help.' },
    makeOptions(),
  );

  assert.equal(result.ok, true);
  assert.equal(result.status, 200);
  assert.equal(result.entry?.status, 'new');
  assert.equal(result.entry?.senderUserId, 'student-1');
  assert.equal(result.entry?.senderRole, 'student');
  assert.equal(result.entry?.kind, 'idea');
  assert.equal(result.entry?.reply, null);
  assert.equal(result.entry?.createdAt, '2026-12-31T10:00:00.000Z');
  assert.deepEqual(await store.listFeedback(), [result.entry]);
});

test('feedback: the sender comes from the actor, not from the request body', async () => {
  const store = makeStore();
  const spoofed = {
    kind: 'bug',
    message: 'The timer kept running after I left.',
    senderUserId: 'admin-1',
    status: 'replied',
  } as SubmitFeedbackInput & { senderUserId: string; status: string };

  const result = await submitFeedback(store, student, spoofed, makeOptions());

  assert.equal(result.entry?.senderUserId, 'student-1');
  assert.equal(result.entry?.status, 'new');
});

test('feedback: no signed-in member and an unknown role are both refused', async () => {
  const store = makeStore();

  const anonymous = await submitFeedback(store, missingActor, { kind: 'idea', message: 'Let me send this.' });
  const outsider = await submitFeedback(store, unknownRole, { kind: 'idea', message: 'Let me send this.' });

  assert.equal(anonymous.status, 401);
  assert.equal(outsider.status, 401);
  assert.deepEqual(await store.listFeedback(), []);
});

test('feedback: the kind and the message are checked before anything is saved', async () => {
  const store = makeStore();

  const checks = [
    { kind: 'complaint', message: 'Something is wrong here.' },
    { kind: 'idea', message: '   ' },
    { kind: 'idea', message: 'no' },
    { kind: 'idea', message: 'x'.repeat(2001) },
    { kind: undefined, message: 'Something is wrong here.' },
    { kind: 'idea', message: 42 },
  ];

  for (const input of checks) {
    const result = await submitFeedback(
      store,
      student,
      input as unknown as SubmitFeedbackInput,
      makeOptions(),
    );
    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
  }
  assert.deepEqual(await store.listFeedback(), []);
});

test('feedback: a message is trimmed and a five character message is accepted', async () => {
  const store = makeStore();
  const result = await submitFeedback(
    store,
    guardian,
    { kind: 'other', message: '  Aa bb  ' },
    makeOptions(),
  );

  assert.equal(result.ok, true);
  assert.equal(result.entry?.message, 'Aa bb');
});

test('feedback: a sender reads only their own feedback, newest first', async () => {
  const store = makeStore();
  const clock = feedbackClock();
  await submitFeedback(store, student, { kind: 'idea', message: 'First thing to say.' }, clock.options());
  clock.at('2026-12-02T09:00:00.000Z');
  await submitFeedback(store, student, { kind: 'bug', message: 'Second thing to say.' }, clock.options());
  clock.at('2026-12-03T09:00:00.000Z');
  await submitFeedback(store, guardian, { kind: 'idea', message: 'A parent note for the team.' }, clock.options());

  const mine = await listMyFeedback(store, student);
  const parents = await listMyFeedback(store, guardian);
  const anonymous = await listMyFeedback(store, missingActor);

  assert.deepEqual(mine.entries?.map((entry) => entry.message), [
    'Second thing to say.',
    'First thing to say.',
  ]);
  assert.deepEqual(parents.entries?.map((entry) => entry.message), ['A parent note for the team.']);
  assert.equal(anonymous.status, 401);
});

test('feedback: the inbox refuses a student, a guardian, a reviewer and a disabled admin', async () => {
  const store = makeStore();
  await submitFeedback(store, student, { kind: 'idea', message: 'A note for the inbox.' }, makeOptions());

  for (const actor of [student, guardian, reviewer, DISABLED_ADMIN, null]) {
    const result = await listFeedbackInbox(store, actor);
    assert.equal(result.status, 403, `actor ${actor?.id ?? 'none'} should be refused`);
  }
  const allowed = await listFeedbackInbox(store, adminOne);
  assert.equal(allowed.status, 200);
  assert.equal(allowed.entries?.length, 1);
});

test('feedback: the inbox shows every sender, newest first, and filters by status', async () => {
  const store = makeStore();
  const clock = feedbackClock();
  const first = await submitFeedback(store, student, { kind: 'idea', message: 'Oldest note here.' }, clock.options());
  clock.at('2026-12-02T09:00:00.000Z');
  await submitFeedback(store, guardian, { kind: 'bug', message: 'Newer note here.' }, clock.options());
  await replyToFeedback(store, adminOne, { feedbackId: first.entry?.feedbackId, body: 'Thanks, noted.' }, laterOptions('2026-12-03T09:00:00.000Z'));

  const all = await listFeedbackInbox(store, adminOne);
  const fresh = await listFeedbackInbox(store, adminOne, { status: 'new' });
  const answered = await listFeedbackInbox(store, adminOne, { status: 'replied' });
  const badFilter = await listFeedbackInbox(store, adminOne, { status: 'closed' as never });

  assert.deepEqual(all.entries?.map((entry) => entry.message), ['Newer note here.', 'Oldest note here.']);
  assert.deepEqual(fresh.entries?.map((entry) => entry.message), ['Newer note here.']);
  assert.deepEqual(answered.entries?.map((entry) => entry.message), ['Oldest note here.']);
  assert.equal(badFilter.status, 400);
});

test('feedback: an admin replies and the sender sees the reply', async () => {
  const store = makeStore();
  const sent = await submitFeedback(store, student, { kind: 'bug', message: 'The hint button vanished.' }, makeOptions('2026-12-01T09:00:00.000Z'));
  const feedbackId = sent.entry?.feedbackId ?? '';

  const reply = await replyToFeedback(
    store,
    adminOne,
    { feedbackId, body: 'Fixed today. Please try again.' },
    laterOptions('2026-12-02T10:00:00.000Z'),
  );

  assert.equal(reply.ok, true);
  assert.equal(reply.status, 200);
  assert.equal(reply.entry?.status, 'replied');
  assert.deepEqual(reply.entry?.reply, {
    body: 'Fixed today. Please try again.',
    byUserId: 'admin-1',
    at: '2026-12-02T10:00:00.000Z',
  });

  const mine = await listMyFeedback(store, student);
  assert.equal(mine.entries?.[0]?.status, 'replied');
  assert.equal(mine.entries?.[0]?.reply?.body, 'Fixed today. Please try again.');

  const inbox = await listFeedbackInbox(store, adminOne, { status: 'replied' });
  assert.equal(inbox.entries?.[0]?.reply?.byUserId, 'admin-1');
});

test('feedback: the reply is recorded in the audit log without the words themselves', async () => {
  const store = makeStore();
  const sent = await submitFeedback(store, student, { kind: 'bug', message: 'The hint button vanished.' }, makeOptions());
  await replyToFeedback(
    store,
    adminOne,
    { feedbackId: sent.entry?.feedbackId, body: 'Fixed today. Please try again.' },
    laterOptions('2026-12-02T10:00:00.000Z'),
  );

  const audit = store.listAudit();
  assert.equal(audit.length, 1);
  assert.equal(audit[0]?.action, 'feedback.replied');
  assert.equal(audit[0]?.actor, 'admin-1');
  assert.equal(audit[0]?.target, sent.entry?.feedbackId);
  const text = JSON.stringify(audit);
  assert.equal(text.includes('hint button vanished'), false);
  assert.equal(text.includes('Fixed today'), false);
});

test('feedback: a reply is refused for an unknown id, a blank reply and a non-admin', async () => {
  const store = makeStore();
  const sent = await submitFeedback(store, student, { kind: 'idea', message: 'A note worth answering.' }, makeOptions());
  const feedbackId = sent.entry?.feedbackId ?? '';

  assert.equal((await replyToFeedback(store, adminOne, { feedbackId: 'missing', body: 'Answer here.' })).status, 404);
  assert.equal((await replyToFeedback(store, adminOne, { feedbackId, body: '   ' })).status, 400);
  assert.equal((await replyToFeedback(store, adminOne, { feedbackId, body: 'x'.repeat(2001) })).status, 400);
  assert.equal((await replyToFeedback(store, student, { feedbackId, body: 'Answer here.' })).status, 403);
  assert.equal((await replyToFeedback(store, DISABLED_ADMIN, { feedbackId, body: 'Answer here.' })).status, 403);
  assert.equal((await store.getFeedback(feedbackId))?.status, 'new');
});

test('feedback: a second reply is refused and the first reply is kept', async () => {
  const store = makeStore();
  const sent = await submitFeedback(store, student, { kind: 'idea', message: 'A note worth answering.' }, makeOptions());
  const feedbackId = sent.entry?.feedbackId ?? '';
  await replyToFeedback(store, adminOne, { feedbackId, body: 'First answer for you.' }, laterOptions('2026-12-02T10:00:00.000Z'));

  const second = await replyToFeedback(store, adminOne, { feedbackId, body: 'Second answer for you.' }, laterOptions('2026-12-03T10:00:00.000Z'));

  assert.equal(second.status, 409);
  assert.equal((await store.getFeedback(feedbackId))?.reply?.body, 'First answer for you.');
  assert.equal(store.listAudit().length, 1);
});
