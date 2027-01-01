import { GuardianError } from './errors';
import type { AuditSink } from './ports';
import { RETENTION_POLICY, cutoffBefore, validateRetentionPolicy } from './retentionPolicy';
import type { RetentionAction, RetentionRule, RetentionStore, RetentionTarget } from './retentionPorts';
import type { RetentionSafetyDecision } from './retentionSafety';

// One retention run: count or change the rows past their keep date, then write one
// audit line with counts only. No child id, name or answer reaches the audit log.

export const DEFAULT_MAX_ROWS_PER_RUN = 2000;
const MAX_ROWS_CEILING = 100_000;

export interface RetentionTypeReport {
  target: RetentionTarget;
  label: string;
  action: RetentionAction;
  keepDays: number;
  cutoff: string;
  /** Rows counted in a dry run, rows changed in an applied run. */
  rows: number;
  /** True when the run stopped at the row cap and more rows are left. */
  capped: boolean;
}

export interface RetentionRunReport {
  startedAt: string;
  requestedMode: RetentionSafetyDecision['requestedMode'];
  dryRun: boolean;
  reasons: readonly string[];
  types: readonly RetentionTypeReport[];
  rows: number;
  cappedTargets: readonly RetentionTarget[];
}

export interface RetentionRunInput {
  store: RetentionStore;
  audit: AuditSink;
  now: Date;
  safety: RetentionSafetyDecision;
  policy?: readonly RetentionRule[];
  maxRowsPerRun?: number;
}

function auditAction(safety: RetentionSafetyDecision): string {
  if (!safety.dryRun) return 'retention.run_applied';
  return safety.requestedMode === 'apply' ? 'retention.run_refused' : 'retention.run_dry_run';
}

export async function runRetention(input: RetentionRunInput): Promise<RetentionRunReport> {
  const policy = input.policy ?? RETENTION_POLICY;
  validateRetentionPolicy(policy);
  const limit = input.maxRowsPerRun ?? DEFAULT_MAX_ROWS_PER_RUN;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_ROWS_CEILING) {
    throw new GuardianError('invalid_input', 400, 'The row cap for one run is out of range.');
  }
  const startedAt = input.now.toISOString();
  const types: RetentionTypeReport[] = [];
  for (const rule of policy) {
    const cutoff = cutoffBefore(input.now, rule.keepDays);
    const rows = await input.store.expire(rule.target, cutoff, limit, input.safety.dryRun);
    types.push({
      target: rule.target,
      label: rule.label,
      action: rule.action,
      keepDays: rule.keepDays,
      cutoff,
      rows,
      capped: rows >= limit,
    });
  }
  const rows = types.reduce((sum, type) => sum + type.rows, 0);
  const counts: Record<string, number> = { total: rows };
  for (const type of types) counts[type.target] = type.rows;
  await input.audit.record({
    id: crypto.randomUUID(),
    actor: 'retention-job',
    action: auditAction(input.safety),
    target: 'retention',
    at: startedAt,
    counts,
  });
  return {
    startedAt,
    requestedMode: input.safety.requestedMode,
    dryRun: input.safety.dryRun,
    reasons: input.safety.reasons,
    types,
    rows,
    cappedTargets: types.filter((type) => type.capped).map((type) => type.target),
  };
}
