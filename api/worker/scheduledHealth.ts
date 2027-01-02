import { createMonitorEvent, noopMonitor, type Monitor } from '../shared';
import type { WorkerEnv } from './env';
import type { HealthEmailJob } from './healthEmail';

export type HealthEmailOutcome = 'skipped' | 'sent';

export type HealthEmailJobFactory = (env: WorkerEnv) => HealthEmailJob | null;

export interface ScheduledHealthEmailOptions {
  factory: HealthEmailJobFactory;
  monitor?: Monitor;
}

/**
 * One daily health-email tick. Missing configuration skips without failing the
 * cron. A send failure is recorded and rethrown so the platform marks the run
 * failed and the owner can investigate.
 */
export async function runScheduledHealthEmail(
  controller: { scheduledTime: number },
  env: WorkerEnv,
  options: ScheduledHealthEmailOptions,
): Promise<HealthEmailOutcome> {
  const monitor = options.monitor ?? noopMonitor;
  const job = options.factory(env);
  if (!job) {
    monitor.record(createMonitorEvent('health_email.skipped', 'warn', { reason: 'not_configured' }));
    return 'skipped';
  }
  try {
    const report = await job.run(new Date(controller.scheduledTime));
    monitor.record(createMonitorEvent('health_email.sent', 'info', {
      status: report.status,
      requests: report.requests,
      errors: report.errors,
      successfulAnswers: report.successfulAnswers,
      reasons: report.reasons.length,
    }));
    return 'sent';
  } catch (error) {
    monitor.record(createMonitorEvent('health_email.failed', 'error', {
      reason: error instanceof Error ? error.name : 'unknown',
    }));
    throw error;
  }
}
