import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryPracticeStore } from '../memory';
import { finishSession, startSession } from '../sessions';

test('starts and finishes practice, check and diagnostic sessions', async () => {
  for (const kind of ['practice', 'check', 'diagnostic'] as const) {
    const store = new MemoryPracticeStore();
    const session = await startSession(store, {
      id: 'session-' + kind, learnerId: 'learner-sample', kind,
      objectiveId: 'objective-sample', startedAt: '2026-12-31T10:00:00.000Z',
    });
    assert.equal(session.kind, kind);
    assert.equal(session.endedAt, null);
    const finished = await finishSession(store, session.id, '2026-12-31T10:10:00.000Z');
    assert.equal(finished?.endedAt, '2026-12-31T10:10:00.000Z');
  }
});

test('missing end time uses the injectable clock', async () => {
  const store = new MemoryPracticeStore();
  await startSession(store, {
    id: 'session-clock', learnerId: 'learner-sample', kind: 'practice',
    objectiveId: 'objective-sample', startedAt: '2026-12-31T10:00:00.000Z',
  });
  const finished = await finishSession(store, 'session-clock', undefined,
    () => new Date('2026-12-31T10:11:12.000Z'));
  assert.equal(finished?.endedAt, '2026-12-31T10:11:12.000Z');
});

test('accepts a valid end timestamp earlier than both start time and machine clock', async () => {
  const store = new MemoryPracticeStore();
  await startSession(store, {
    id: 'session-historical', learnerId: 'learner-sample', kind: 'check',
    objectiveId: 'objective-sample', startedAt: '2026-12-31T10:00:00.000Z',
  });
  const finished = await finishSession(store, 'session-historical', '2020-01-01T00:00:00.000Z');
  assert.equal(finished?.endedAt, '2020-01-01T00:00:00.000Z');
});

test('session finish is idempotent and missing sessions return null', async () => {
  const store = new MemoryPracticeStore();
  assert.equal(await finishSession(store, 'missing-session', '2026-12-31T10:10:00.000Z'), null);
  await startSession(store, {
    id: 'session-one', learnerId: 'learner-sample', kind: 'practice', objectiveId: 'objective-sample',
  });
  await finishSession(store, 'session-one', '2026-12-31T10:10:00.000Z');
  const repeated = await finishSession(store, 'session-one', '2026-12-31T10:20:00.000Z');
  assert.equal(repeated?.endedAt, '2026-12-31T10:10:00.000Z');
});

test('rejects invalid session input and duplicate ids', async () => {
  const store = new MemoryPracticeStore();
  await assert.rejects(() => startSession(store, {
    learnerId: '', kind: 'practice', objectiveId: 'objective-sample',
  }));
  await assert.rejects(() => startSession(store, {
    learnerId: 'learner-sample', kind: 'practice', objectiveId: '',
  }));
  await assert.rejects(() => startSession(store, {
    learnerId: 'learner-sample', kind: 'practice', objectiveId: 'objective-sample',
    startedAt: 'not-a-date',
  }));
  await assert.rejects(() => startSession(store, {
    learnerId: 'learner-sample', kind: 'practice', objectiveId: 'objective-sample',
    startedAt: 'not-a-date',
  }));
  await startSession(store, {
    id: 'session-one', learnerId: 'learner-sample', kind: 'practice', objectiveId: 'objective-sample',
  });
  await assert.rejects(() => startSession(store, {
    id: 'session-one', learnerId: 'learner-sample', kind: 'check', objectiveId: 'objective-sample',
  }));
});

test('startSession can use an injected clock for deterministic start times', async () => {
  const store = new MemoryPracticeStore();
  const session = await startSession(store, {
    id: 'session-start-clock', learnerId: 'learner-sample',
    kind: 'diagnostic', objectiveId: 'objective-sample',
  }, () => new Date('2026-12-31T09:08:07.000Z'));
  assert.equal(session.startedAt, '2026-12-31T09:08:07.000Z');
});
test('rejects invalid clocks when a timestamp must be generated', async () => {
  const store = new MemoryPracticeStore();
  await assert.rejects(() => startSession(store, {
    id: 'session-invalid-clock', learnerId: 'learner-sample',
    kind: 'practice', objectiveId: 'objective-sample',
  }, () => new Date('invalid')));
  await startSession(store, {
    id: 'session-invalid-end-clock', learnerId: 'learner-sample',
    kind: 'practice', objectiveId: 'objective-sample',
  });
  await assert.rejects(() => finishSession(
    store, 'session-invalid-end-clock', undefined, () => new Date('invalid'),
  ), /clock returned an invalid date/);
});
