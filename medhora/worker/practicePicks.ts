import type { Client } from '@libsql/client/web';
import type { AdaptivePick } from './adaptiveNext';

// Saved adaptive picks: one row per pick, with the reason the engine gave.

export type StoredPick = {
  curriculumId: string;
  topic: string;
  code: string;
  ruleId: string;
  reason: string;
  parentReason: string;
  createdAt: string;
};

export async function savePick(db: Client, uid: string, pick: AdaptivePick): Promise<void> {
  await db.execute({
    sql: `INSERT INTO practice_picks
            (uid, curriculum_id, subject, topic, objective_code, rule_id, reason, parent_reason)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      uid,
      pick.curriculumId,
      pick.subject,
      pick.topic,
      pick.code,
      pick.ruleId,
      pick.reason,
      pick.parentReason,
    ],
  });
}

export async function listRecentPicks(
  db: Client,
  uid: string,
  limit: number,
): Promise<StoredPick[]> {
  const result = await db.execute({
    sql: `SELECT curriculum_id, topic, objective_code, rule_id, reason, parent_reason, created_at
          FROM practice_picks
          WHERE uid = ?
          ORDER BY created_at DESC, id DESC
          LIMIT ?`,
    args: [uid, limit],
  });
  return result.rows.map((row) => ({
    curriculumId: String(row.curriculum_id),
    topic: String(row.topic),
    code: String(row.objective_code),
    ruleId: String(row.rule_id),
    reason: String(row.reason),
    parentReason: String(row.parent_reason),
    createdAt: String(row.created_at),
  }));
}
