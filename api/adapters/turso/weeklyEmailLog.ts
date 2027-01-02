import type { WeeklyEmailLog } from '../../guardian/weeklyParentEmailSend';
import type { SqlClient } from '../sqlClient';

// TASK-078: the sent-once-per-week record in the canonical database. The primary
// key is learner + parent reference + week, so a second insert for the same week
// fails loudly instead of sending a parent the same email twice.
export class TursoWeeklyEmailLog implements WeeklyEmailLog {
  public constructor(private readonly sql: SqlClient) {}

  public async hasSent(key: string): Promise<boolean> {
    const [learnerId, parentRef, weekOf] = splitKey(key);
    const result = await this.sql.query(
      'SELECT sent_at FROM weekly_parent_emails WHERE learner_id = ? AND parent_ref = ? AND week_of = ? LIMIT 1',
      [learnerId, parentRef, weekOf],
    );
    return result.rows.length > 0;
  }

  public async record(key: string, sentAt: string): Promise<void> {
    const [learnerId, parentRef, weekOf] = splitKey(key);
    await this.sql.execute(
      'INSERT INTO weekly_parent_emails (learner_id, parent_ref, week_of, sent_at) VALUES (?, ?, ?, ?)',
      [learnerId, parentRef, weekOf, sentAt],
    );
  }
}

function splitKey(key: string): [string, string, string] {
  const parts = key.split(':');
  if (parts.length !== 3 || parts.some((part) => part === '')) {
    throw new RangeError('A weekly email key is learner, parent reference and week.');
  }
  return [parts[0] as string, parts[1] as string, parts[2] as string];
}
