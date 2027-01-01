import type { RetentionRunReport } from '../guardian';
import { createMonitorEvent, noopMonitor } from '../shared';
import type { Monitor } from '../shared';
import type { WorkerEnv } from './env';

// The scheduled retention entry. It decides whether to run, hands the work to a
// job, and records what happened. No route and no request touches this path.

export type RetentionModeSetting = 'off' | 'dry-run' | 'apply';

export interface RetentionJob {
  /** Runs one retention pass at the given time and returns its report. */
  run(at: Date): Promise<RetentionRunReport>;
}

export type RetentionJobFactory = (env: WorkerEnv) => RetentionJob | null;

export type ScheduledOutcome = 'skipped' | 'completed' | 'failed';

/** A cron value we do not recognise stops the job rather than guessing. */
export function resolveRetentionMode(env: WorkerEnv): RetentionModeSetting {
  const raw = (env.RETENTION_MODE ?? '').trim().toLowerCase();
  if (raw === '') return 'dry-run';
  if (raw === 'off' || raw === 'dry-run' || raw === 'apply') return raw;
  return 'off';
}

export interface ScheduledRetentionOptions {
  factory: RetentionJobFactory;
  monitor?: Monitor;
}

/**
 * One cron tick. A tick with no job or with the job switched off records why and
 * returns. A failed tick records the failure and rethrows, so the platform marks
 * the invocation as failed and the runbook alert fires.
 */
export async function runScheduledRetention(
  controller: { scheduledTime: number },
  env: WorkerEnv,
  options: ScheduledRetentionOptions,
): Promise<ScheduledOutcome> {
  const monitor = options.monitor ?? noopMonitor;
  const mode = resolveRetentionMode(env);
  if (mode === 'off') {
    monitor.record(createMonitorEvent('retention.skipped', 'info', { reason: 'mode_off' }));
    return 'skipped';
  }
  const job = options.factory(env);
  if (!job) {
    monitor.record(createMonitorEvent('retention.skipped', 'warn', { reason: 'not_configured' }));
    return 'skipped';
  }
  const at = new Date(controller.scheduledTime);
  try {
    const report = await job.run(at);
    monitor.record(createMonitorEvent(report.dryRun ? 'retention.dry_run' : 'retention.applied', 'info', {
      rows: report.rows,
      types: report.types.length,
      capped: report.cappedTargets.length,
      refusals: report.reasons.length,
    }));
    return 'completed';
  } catch (error) {
    monitor.record(createMonitorEvent('retention.failed', 'error', {
      reason: error instanceof Error ? error.name : 'unknown',
    }));
    throw error;
  }
}
