import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryAuditSink } from '../memory';
import { MemoryRetentionStore } from '../retentionMemory';
import { RETENTION_POLICY } from '../retentionPolicy';
import { DEFAULT_MAX_ROWS_PER_RUN, runRetention } from '../retentionRun';
import { checkRetentionSafety, type RetentionSafetyInput } from '../retentionSafety';

const NOW = new Date('2027-03-01T02:00:00.000Z');
const LONG_AGO = '2024-06-01T00:00:00.000Z';

function seeded(): MemoryRetentionStore {
  const store = new MemoryRetentionStore();
  store.attempts.push(
    {
      id: 'attempt-old',
      sessionId: 'session-old',
      at: LONG_AGO,
      response: 'synthetic answer',
      misconceptionCode: 'carry-error',
    },
    {
      id: 'attempt-old-with-note',
      sessionId: 'session-old',
      at: LONG_AGO,
      response: 'synthetic answer two',
      misconceptionCode: 'place-value',
    },
    {
      id: 'attempt-new',
      sessionId: 'session-new',
      at: '2027-02-28T00:00:00.000Z',
      response: 'synthetic answer three',
      misconceptionCode: null,
    },
  );
  store.sessions.push(
    { id: 'session-old', startedAt: LONG_AGO },
    { id: 'session-empty-old', startedAt: LONG_AGO },
    { id: 'session-new', startedAt: '2027-02-28T00:00:00.000Z' },
  );
  // The note is recent, so its attempt must survive this run even though the
  // attempt itself is long past its keep date.
  store.misconceptionNotes.push({ id: 'note-recent', attemptId: 'attempt-old-with-note', at: '2027-02-27T00:00:00.000Z' });
  store.mastery.push(
    { learnerId: 'learner-synthetic', objectiveId: 'objective-old', lastSeen: LONG_AGO },
    { learnerId: 'learner-synthetic', objectiveId: 'objective-new', lastSeen: '2027-02-28T00:00:00.000Z' },
  );
  store.ledger.push(
    { learnerId: 'learner-synthetic', attemptId: 'attempt-old', appliedAt: LONG_AGO },
    { learnerId: 'learner-synthetic', attemptId: 'attempt-new', appliedAt: '2027-02-28T00:00:00.000Z' },
  );
  store.auditLines.push(
    { id: 'audit-request-old', action: 'api.request', at: LONG_AGO },
    { id: 'audit-request-new', action: 'api.request', at: '2027-02-28T00:00:00.000Z' },
    { id: 'audit-decision-old', action: 'guardian.data_deleted', at: LONG_AGO },
  );
  store.setRestorePoint({ id: 'restore-synthetic', createdAt: '2027-03-01T00:30:00.000Z' });
  return store;
}

function safety(overrides: Partial<RetentionSafetyInput> = {}) {
  return checkRetentionSafety({
    now: NOW,
    requestedMode: 'apply',
    environment: 'production',
    applyFlagEnabled: true,
    latestRestorePoint: { id: 'restore-synthetic', createdAt: '2027-03-01T00:30:00.000Z' },
    ...overrides,
  });
}

test('a dry run counts what would expire and changes nothing', async () => {
  const store = seeded();
  const audit = new MemoryAuditSink();
  const report = await runRetention({
    store,
    audit,
    now: NOW,
    safety: safety({ requestedMode: 'dry-run' }),
  });
  assert.equal(report.dryRun, true);
  assert.equal(store.attempts.length, 3);
  assert.equal(store.sessions.length, 3);
  assert.equal(store.mastery.length, 2);
  assert.equal(store.auditLines.length, 3);
  assert.equal(report.types.find((type) => type.target === 'practice_attempts')?.rows, 1);
  const entries = await audit.list();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].action, 'retention.run_dry_run');
});

test('an allowed run removes old rows and keeps recent ones', async () => {
  const store = seeded();
  const audit = new MemoryAuditSink();
  const report = await runRetention({ store, audit, now: NOW, safety: safety() });
  assert.equal(report.dryRun, false);

  assert.deepEqual(store.sessions.map((row) => row.id).sort(), ['session-new', 'session-old'].sort());
  assert.deepEqual(
    store.attempts.map((row) => row.id).sort(),
    ['attempt-new', 'attempt-old-with-note'].sort(),
  );
  assert.deepEqual(store.mastery.map((row) => row.objectiveId), ['objective-new']);
  assert.deepEqual(store.ledger.map((row) => row.attemptId), ['attempt-new']);
  // The routine request line expires. The decision line stays for good.
  assert.deepEqual(
    store.auditLines.map((row) => row.id).sort(),
    ['audit-decision-old', 'audit-request-new'].sort(),
  );

  const entries = await audit.list();
  assert.equal(entries[0].action, 'retention.run_applied');
  assert.equal(entries[0].target, 'retention');
});

test('the saved answer is cleared but the attempt and its mark stay', async () => {
  const store = seeded();
  await runRetention({
    store,
    audit: new MemoryAuditSink(),
    now: NOW,
    safety: safety(),
    policy: RETENTION_POLICY.filter((rule) => rule.target === 'attempt_answers'),
  });
  const cleared = store.attempts.find((row) => row.id === 'attempt-old');
  assert.ok(cleared);
  assert.equal(cleared.response, '');
  assert.equal(cleared.misconceptionCode, null);
  assert.equal(store.attempts.length, 3);
});

test('a refused apply removes nothing and says why', async () => {
  const store = seeded();
  const audit = new MemoryAuditSink();
  const decision = safety({ applyFlagEnabled: false });
  const report = await runRetention({ store, audit, now: NOW, safety: decision });
  assert.equal(report.dryRun, true);
  assert.ok(report.reasons.some((reason) => /flag is off/i.test(reason)));
  assert.equal(store.attempts.length, 3);
  assert.equal(store.sessions.length, 3);
  const entries = await audit.list();
  assert.equal(entries[0].action, 'retention.run_refused');
});

test('the row cap stops a runaway run and is reported', async () => {
  const store = seeded();
  const report = await runRetention({
    store,
    audit: new MemoryAuditSink(),
    now: NOW,
    safety: safety(),
    maxRowsPerRun: 1,
  });
  assert.ok(report.cappedTargets.length > 0);
  assert.equal(report.types.every((type) => type.rows <= 1), true);
  assert.ok(store.attempts.length >= 2);
});

test('the audit line holds counts only, never a learner id or an answer', async () => {
  const store = seeded();
  const audit = new MemoryAuditSink();
  await runRetention({ store, audit, now: NOW, safety: safety() });
  const entries = await audit.list();
  const serialised = JSON.stringify(entries);
  assert.ok(!serialised.includes('learner-synthetic'));
  assert.ok(!serialised.includes('synthetic answer'));
  assert.equal(entries[0].counts?.total !== undefined, true);
});

test('the default row cap is a real number', () => {
  assert.ok(Number.isInteger(DEFAULT_MAX_ROWS_PER_RUN));
  assert.ok(DEFAULT_MAX_ROWS_PER_RUN > 0);
});

test('a bad row cap is refused', async () => {
  await assert.rejects(
    () => runRetention({
      store: seeded(),
      audit: new MemoryAuditSink(),
      now: NOW,
      safety: safety(),
      maxRowsPerRun: 0,
    }),
    /row cap/i,
  );
});
