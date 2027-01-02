import type { Client } from '@libsql/client/web';

export type AccessDb = Pick<Client, 'execute'>;

/** A teacher is an enabled account with an active grant; an admin also passes. */
export async function canTeach(db: AccessDb, uid: string): Promise<boolean> {
  const result = await db.execute({
    sql: `SELECT 1 FROM users u
          LEFT JOIN teacher_accounts t ON t.uid = u.uid AND t.revoked_at IS NULL
          WHERE u.uid = ? AND u.enabled = 1 AND (u.role = 'admin' OR t.uid IS NOT NULL)
          LIMIT 1`,
    args: [uid],
  });
  return result.rows.length > 0;
}

export async function isStudent(db: AccessDb, uid: string): Promise<boolean> {
  const result = await db.execute({
    sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?',
    args: [uid],
  });
  return result.rows.length > 0 && String(result.rows[0]?.persona) === 'student';
}
