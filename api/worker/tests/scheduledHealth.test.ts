import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateDailyHealth, MemoryMonitor } from '../../shared';
import type { WorkerEnv } from '../env';
import type { HealthEmailJob } from '../healthEmail';
import { runScheduledHealthEmail } from '../scheduledHealth';

const NOW = new Date('2027-03-01T02:00:00.000Z');
const CONTROLLER = { scheduledTime: NOW.getTime() };
const ENV: WorkerEnv = { ENVIRONMENT: 'production' };

function fixedJob(result: 'ok' | 'alert' | Error): HealthEmailJob {
  return {
    async run(at: Date) {
      if (result instanceof Error) throw result;
      return evaluateDailyHealth(
        result === 'alert'
          ? { requests: 20, errors: 2, successfulAnswers: 0 }
          : { requests: 100, errors: 1, successfulAnswers: 20 },
        at,
      );
    },
  };
}

test('missing configuration skips without failing the cron', async () => {
  const monitor = new MemoryMonitor();
  const outcome = await runScheduledHealthEmail({ ...CONTROLLER }, ENV, {
    factory: () => null,
    monitor,
  });
  assert.equal(outcome, 'skipped');
  assert.equal(monitor.events[0]?.name, 'health_email.skipped');
  assert.equal(monitor.events[0]?.fields.reason, 'not_configured');
});

test('a sent email records aggregate counts only', async () => {
  const monitor = new MemoryMonitor();
  const outcome = await runScheduledHealthEmail({ ...CONTROLLER }, ENV, {
    factory: () => fixedJob('alert'),
    monitor,
  });
  assert.equal(outcome, 'sent');
  assert.equal(monitor.events[0]?.name, 'health_email.sent');
  assert.equal(monitor.events[0]?.fields.status, 'alert');
  assert.equal(monitor.events[0]?.fields.successfulAnswers, 0);
  assert.equal('to' in (monitor.events[0]?.fields ?? {}), false);
});

test('a failed email is recorded and rethrown', async () => {
  const monitor = new MemoryMonitor();
  await assert.rejects(
    () => runScheduledHealthEmail({ ...CONTROLLER }, ENV, {
      factory: () => fixedJob(new Error('synthetic email failure')),
      monitor,
    }),
    /synthetic email failure/,
  );
  assert.equal(monitor.events[0]?.name, 'health_email.failed');
  assert.equal(monitor.events[0]?.level, 'error');
});
