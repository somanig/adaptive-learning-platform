import { readInteger } from '../adapters/turso/rows';
import type { SqlClient } from '../adapters/sqlClient';
import { DAILY_HEALTH_WINDOW_MS } from '../shared';

/** Counts correct MEDHORA practice attempts in the 24-hour health window. */
export async function readSuccessfulAnswers(sql: SqlClient, now: Date): Promise<number> {
  const since = new Date(now.getTime() - DAILY_HEALTH_WINDOW_MS).toISOString();
  const until = now.toISOString();
  const result = await sql.query(
    `SELECT COUNT(*) AS successful_answers
       FROM practice_attempts
      WHERE outcome = 'correct'
        AND created_at >= datetime(?)
        AND created_at <= datetime(?)`,
    [since, until],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Successful answer count returned no row.');
  const count = readInteger(row, 'successful_answers');
  if (count < 0) throw new Error('Successful answer count is negative.');
  return count;
}
