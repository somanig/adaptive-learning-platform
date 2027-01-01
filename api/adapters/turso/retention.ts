import type { RestorePointRef, RetentionStore, RetentionTarget } from '../../guardian';
import type { SqlClient } from '../sqlClient';
import { readInteger, readNullableText, readText } from './rows';

// Turso implementation of RetentionStore. Each target is one fixed statement pair,
// so a caller cannot widen it into another table. Every value is a bound
// parameter and every statement is capped by LIMIT.
//
// Two statements carry a guard:
// - an attempt is kept while a saved mistake note still points at it,
// - a session is kept while an attempt still points at it.
// Without those guards a capped run could leave a row pointing at a row that is
// already gone.

const ATTEMPT_ANSWER_FILTER = "at < ? AND (response <> '' OR misconception_code IS NOT NULL)";

const PLANS: Readonly<Record<RetentionTarget, { count: string; apply: string }>> = {
  attempt_answers: {
    count:
      'SELECT COUNT(*) AS n FROM (SELECT id FROM attempts WHERE '
      + `${ATTEMPT_ANSWER_FILTER} ORDER BY at ASC, id ASC LIMIT ?)`,
    apply:
      'UPDATE attempts SET response = \'\', misconception_code = NULL WHERE id IN '
      + `(SELECT id FROM attempts WHERE ${ATTEMPT_ANSWER_FILTER} ORDER BY at ASC, id ASC LIMIT ?)`,
  },
  misconception_notes: {
    count:
      'SELECT COUNT(*) AS n FROM (SELECT id FROM misconception_events WHERE at < ? '
      + 'ORDER BY at ASC, id ASC LIMIT ?)',
    apply:
      'DELETE FROM misconception_events WHERE id IN (SELECT id FROM misconception_events '
      + 'WHERE at < ? ORDER BY at ASC, id ASC LIMIT ?)',
  },
  practice_attempts: {
    count:
      'SELECT COUNT(*) AS n FROM (SELECT a.id FROM attempts a WHERE a.at < ? AND NOT EXISTS '
      + '(SELECT 1 FROM misconception_events m WHERE m.attempt_id = a.id) '
      + 'ORDER BY a.at ASC, a.id ASC LIMIT ?)',
    apply:
      'DELETE FROM attempts WHERE id IN (SELECT a.id FROM attempts a WHERE a.at < ? AND NOT EXISTS '
      + '(SELECT 1 FROM misconception_events m WHERE m.attempt_id = a.id) '
      + 'ORDER BY a.at ASC, a.id ASC LIMIT ?)',
  },
  practice_sessions: {
    count:
      'SELECT COUNT(*) AS n FROM (SELECT s.id FROM sessions s WHERE s.started_at < ? AND NOT EXISTS '
      + '(SELECT 1 FROM attempts a WHERE a.session_id = s.id) '
      + 'ORDER BY s.started_at ASC, s.id ASC LIMIT ?)',
    apply:
      'DELETE FROM sessions WHERE id IN (SELECT s.id FROM sessions s WHERE s.started_at < ? AND NOT EXISTS '
      + '(SELECT 1 FROM attempts a WHERE a.session_id = s.id) '
      + 'ORDER BY s.started_at ASC, s.id ASC LIMIT ?)',
  },
  mastery_ledger: {
    count:
      'SELECT COUNT(*) AS n FROM (SELECT rowid AS rid FROM mastery_applied_attempts '
      + 'WHERE applied_at < ? ORDER BY applied_at ASC, rid ASC LIMIT ?)',
    apply:
      'DELETE FROM mastery_applied_attempts WHERE rowid IN (SELECT rowid FROM mastery_applied_attempts '
      + 'WHERE applied_at < ? ORDER BY applied_at ASC, rowid ASC LIMIT ?)',
  },
  mastery_evidence: {
    count:
      'SELECT COUNT(*) AS n FROM (SELECT rowid AS rid FROM mastery WHERE last_seen < ? '
      + 'ORDER BY last_seen ASC, rid ASC LIMIT ?)',
    apply:
      'DELETE FROM mastery WHERE rowid IN (SELECT rowid FROM mastery WHERE last_seen < ? '
      + 'ORDER BY last_seen ASC, rowid ASC LIMIT ?)',
  },
  request_audit_lines: {
    // Only routine request lines expire. Decision lines are never touched.
    count:
      "SELECT COUNT(*) AS n FROM (SELECT id FROM audit_log WHERE action = 'api.request' AND at < ? "
      + 'ORDER BY at ASC, id ASC LIMIT ?)',
    apply:
      "DELETE FROM audit_log WHERE id IN (SELECT id FROM audit_log WHERE action = 'api.request' AND at < ? "
      + 'ORDER BY at ASC, id ASC LIMIT ?)',
  },
};

export class TursoRetentionStore implements RetentionStore {
  public constructor(private readonly sql: SqlClient) {}

  public async expire(
    target: RetentionTarget,
    cutoff: string,
    limit: number,
    dryRun: boolean,
  ): Promise<number> {
    const plan = PLANS[target];
    if (!plan) throw new Error(`No retention statement for ${String(target)}.`);
    if (dryRun) {
      const result = await this.sql.query(plan.count, [cutoff, limit]);
      const row = result.rows[0];
      return row ? readInteger(row, 'n') : 0;
    }
    const result = await this.sql.execute(plan.apply, [cutoff, limit]);
    return result.rowsAffected;
  }

  public async latestRestorePoint(): Promise<RestorePointRef | null> {
    let result;
    try {
      result = await this.sql.query(
        'SELECT id, created_at FROM restore_points ORDER BY created_at DESC, id DESC LIMIT 1',
      );
    } catch (error) {
      // No restore point table means no restore point: the run still counts and
      // the safety gate refuses to delete.
      const message = error instanceof Error ? error.message : String(error);
      if (/no such table/i.test(message)) return null;
      throw error;
    }
    const row = result.rows[0];
    if (!row) return null;
    const createdAt = readNullableText(row, 'created_at');
    if (!createdAt) return null;
    return { id: readText(row, 'id'), createdAt };
  }
}
