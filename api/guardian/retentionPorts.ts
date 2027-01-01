// Store contract for retention expiry. The target list is closed, so no caller
// can turn it into a query against another table. Accounts, guardian links,
// consents, data requests, content and decision audit lines have no target here
// on purpose: this job can never expire them.

export type RetentionTarget =
  | 'attempt_answers'
  | 'misconception_notes'
  | 'practice_attempts'
  | 'practice_sessions'
  | 'mastery_ledger'
  | 'mastery_evidence'
  | 'request_audit_lines';

export type RetentionAction = 'delete' | 'anonymise';

export interface RetentionRule {
  target: RetentionTarget;
  /** Plain words, used by the policy page and the run report. */
  label: string;
  action: RetentionAction;
  keepDays: number;
  reason: string;
}

export interface RestorePointRef {
  id: string;
  createdAt: string; // ISO 8601 UTC
}

export interface RetentionStore {
  /**
   * Rows this rule would change, capped at `limit`. With `dryRun` the store only
   * counts and writes nothing.
   */
  expire(
    target: RetentionTarget,
    cutoff: string,
    limit: number,
    dryRun: boolean,
  ): Promise<number>;

  /** Newest database restore point, or null when none is recorded. */
  latestRestorePoint(): Promise<RestorePointRef | null>;
}
