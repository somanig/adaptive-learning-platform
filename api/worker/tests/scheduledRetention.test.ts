import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkRetentionSafety,
  MemoryAuditSink,
  MemoryRetentionStore,
  runRetention,
  type RetentionRunReport,
} from '../../guardian';
import { MemoryMonitor } from '../../shared';
import type { WorkerEnv } from '../env';
import { resolveRetentionMode, runScheduledRetention, type RetentionJob } from '../scheduled';

const NOW = new Date('2027-03-01T02:00:00.000Z');
const CONTROLLER = { scheduledTime: NOW.getTime() };
const ENV: WorkerEnv = { ENVIRONMENT: 'production', RETENTION_MODE: 'apply' };

function report(dryRun: boolean): RetentionRunReport {
  return {
    startedAt: NOW.toISOString(),
    requestedMode: dryRun ? 'dry-run' : 'apply',
    dryRun,
    reasons: dryRun ? ['The retention flag is off.'] : [],
    types: [],
    rows: 0,
    cappedTargets: [],
  };
}

function fixedJob(result: RetentionRunReport | Error): RetentionJob {
  return {
    async run(): Promise<RetentionRunReport> {
      if (result instanceof Error) throw result;
      return result;
    },
  };
}

test('the mode reads from the environment and fails closed on an unknown value', () => {
  assert.equal(resolveRetentionMode({}), 'dry-run');
  assert.equal(resolveRetentionMode({ RETENTION_MODE: '  ' }), 'dry-run');
  assert.equal(resolveRetentionMode({ RETENTION_MODE: 'APPLY' }), 'apply');
  assert.equal(resolveRetentionMode({ RETENTION_MODE: 'dry-run' }), 'dry-run');
  assert.equal(resolveRetentionMode({ RETENTION_MODE: 'off' }), 'off');
  assert.equal(resolveRetentionMode({ RETENTION_MODE: 'sometimes' }), 'off');
});

test('a tick with the job switched off does nothing', async () => {
  const monitor = new MemoryMonitor();
  let built = 0;
  const outcome = await runScheduledRetention({ ...CONTROLLER }, { RETENTION_MODE: 'off' }, {
    factory: () => { built += 1; return fixedJob(report(false)); },
    monitor,
  });
  assert.equal(outcome, 'skipped');
  assert.equal(built, 0);
  assert.equal(monitor.events[0].name, 'retention.skipped');
  assert.equal(monitor.events[0].fields.reason, 'mode_off');
});

test('a Worker without database values records why it skipped', async () => {
  const monitor = new MemoryMonitor();
  const outcome = await runScheduledRetention({ ...CONTROLLER }, ENV, {
    factory: () => null,
    monitor,
  });
  assert.equal(outcome, 'skipped');
  assert.equal(monitor.events[0].name, 'retention.skipped');
  assert.equal(monitor.events[0].fields.reason, 'not_configured');
});

test('a counted run is recorded as a dry run', async () => {
  const monitor = new MemoryMonitor();
  const outcome = await runScheduledRetention({ ...CONTROLLER }, ENV, {
    factory: () => fixedJob(report(true)),
    monitor,
  });
  assert.equal(outcome, 'completed');
  assert.equal(monitor.events[0].name, 'retention.dry_run');
});

test('a deleting run is recorded as applied', async () => {
  const monitor = new MemoryMonitor();
  const outcome = await runScheduledRetention({ ...CONTROLLER }, ENV, {
    factory: () => fixedJob(report(false)),
    monitor,
  });
  assert.equal(outcome, 'completed');
  assert.equal(monitor.events[0].name, 'retention.applied');
});

test('a failing run is recorded and rethrown so the platform marks it failed', async () => {
  const monitor = new MemoryMonitor();
  await assert.rejects(
    () => runScheduledRetention({ ...CONTROLLER }, ENV, {
      factory: () => fixedJob(new Error('synthetic database failure')),
      monitor,
    }),
    /synthetic database failure/,
  );
  assert.equal(monitor.events[0].name, 'retention.failed');
  assert.equal(monitor.events[0].level, 'error');
});

function seededStore(): MemoryRetentionStore {
  const store = new MemoryRetentionStore();
  store.sessions.push({ id: 'session-old', startedAt: '2024-06-01T00:00:00.000Z' });
  store.attempts.push({
    id: 'attempt-old',
    sessionId: 'session-old',
    at: '2024-06-01T00:00:00.000Z',
    response: 'synthetic answer',
    misconceptionCode: null,
  });
  store.setRestorePoint({ id: 'restore-synthetic', createdAt: '2027-03-01T00:30:00.000Z' });
  return store;
}

function jobOver(
  store: MemoryRetentionStore,
  env: WorkerEnv,
  applyFlagEnabled: boolean,
  audit: MemoryAuditSink = new MemoryAuditSink(),
): RetentionJob {
  return {
    async run(at: Date): Promise<RetentionRunReport> {
      const safety = checkRetentionSafety({
        now: at,
        requestedMode: resolveRetentionMode(env) === 'apply' ? 'apply' : 'dry-run',
        environment: env.ENVIRONMENT ?? null,
        applyFlagEnabled,
        latestRestorePoint: await store.latestRestorePoint(),
      });
      return runRetention({ store, audit, now: at, safety });
    },
  };
}

test('a tick with the flag off counts the old rows and keeps them', async () => {
  const store = seededStore();
  const monitor = new MemoryMonitor();
  const outcome = await runScheduledRetention({ ...CONTROLLER }, ENV, {
    factory: (env) => jobOver(store, env, false),
    monitor,
  });
  assert.equal(outcome, 'completed');
  assert.equal(monitor.events[0].name, 'retention.dry_run');
  assert.equal(store.attempts.length, 1);
  assert.equal(store.sessions.length, 1);
});

test('a tick with every check passed deletes the old child rows', async () => {
  const store = seededStore();
  const audit = new MemoryAuditSink();
  const outcome = await runScheduledRetention({ ...CONTROLLER }, ENV, {
    factory: (env) => jobOver(store, env, true, audit),
    monitor: new MemoryMonitor(),
  });
  assert.equal(outcome, 'completed');
  assert.equal(store.attempts.length, 0);
  assert.equal(store.sessions.length, 0);
  const entries = await audit.list();
  assert.equal(entries[0].action, 'retention.run_applied');
});

test('a stale restore point stops the tick from deleting', async () => {
  const store = seededStore();
  store.setRestorePoint({ id: 'restore-stale', createdAt: '2027-02-20T00:00:00.000Z' });
  await runScheduledRetention({ ...CONTROLLER }, ENV, {
    factory: (env) => jobOver(store, env, true),
    monitor: new MemoryMonitor(),
  });
  assert.equal(store.attempts.length, 1);
});
