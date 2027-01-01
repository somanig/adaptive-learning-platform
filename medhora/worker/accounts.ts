import type { Client } from '@libsql/client/web';

type AccountDb = Pick<Client, 'execute'> & Partial<Pick<Client, 'batch'>>;

export interface AccountRow {
  uid: string;
  role: string;
  storedRole: string;
  teacherApproved: boolean;
  enabled: number;
  displayName: string | null;
  primaryLevel: number | null;
  pathway: string | null;
}

export interface UpdateAccountParams {
  targetUid: string;
  actorUid: string;
  role?: string;
  enabled?: boolean | number;
}

export interface UpdateAccountResult {
  ok: boolean;
  status: number;
  error?: string;
  updated?: boolean;
  uid?: string;
  role?: string;
  enabled?: number;
}

const ALLOWED_ROLES = new Set(['student', 'guardian', 'teacher', 'admin']);

function accountFromRow(rawRow: Record<string, unknown>): AccountRow {
  const storedRole = rawRow.stored_role === undefined || rawRow.stored_role === null
    ? String(rawRow.role)
    : String(rawRow.stored_role);
  return {
    uid: String(rawRow.uid),
    role: String(rawRow.role),
    storedRole,
    teacherApproved: Number(rawRow.teacher_approved) === 1,
    enabled: Number(rawRow.enabled) === 1 ? 1 : 0,
    displayName: rawRow.display_name === null || rawRow.display_name === undefined ? null : String(rawRow.display_name),
    primaryLevel: rawRow.primary_level === null || rawRow.primary_level === undefined ? null : Number(rawRow.primary_level),
    pathway: rawRow.pathway === null || rawRow.pathway === undefined ? null : String(rawRow.pathway),
  };
}

async function loadAccount(db: AccountDb, uid: string): Promise<AccountRow | null> {
  const result = await db.execute({
    sql: `SELECT u.uid AS uid,
      CASE WHEN t.uid IS NOT NULL AND u.role <> 'admin' THEN 'teacher' ELSE u.role END AS role,
      u.role AS stored_role,
      CASE WHEN t.uid IS NOT NULL THEN 1 ELSE 0 END AS teacher_approved,
      u.enabled AS enabled,
      COALESCE(ap.display_name, mp.full_name) AS display_name,
      COALESCE(mp.primary_level, sp.primary_level) AS primary_level,
      COALESCE(mp.maths_pathway, sp.maths_pathway) AS pathway
      FROM users u
      LEFT JOIN teacher_accounts t ON t.uid = u.uid AND t.revoked_at IS NULL
      LEFT JOIN account_profiles ap ON ap.uid = u.uid
      LEFT JOIN medhora_profiles mp ON mp.uid = u.uid
      LEFT JOIN student_profiles sp ON sp.uid = u.uid
      WHERE u.uid = ?`,
    args: [uid],
  });
  const row = result.rows[0] as Record<string, unknown> | undefined;
  return row ? accountFromRow(row) : null;
}

async function countActiveAdmins(db: AccountDb): Promise<number> {
  const result = await db.execute({
    sql: "SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND enabled = 1",
    args: [],
  });
  return Number((result.rows[0] as Record<string, unknown> | undefined)?.total ?? 0);
}

export async function listAccounts(db: AccountDb): Promise<AccountRow[]> {
  const result = await db.execute({
    sql: `SELECT u.uid AS uid,
      CASE WHEN t.uid IS NOT NULL AND u.role <> 'admin' THEN 'teacher' ELSE u.role END AS role,
      u.role AS stored_role,
      CASE WHEN t.uid IS NOT NULL THEN 1 ELSE 0 END AS teacher_approved,
      u.enabled AS enabled,
      COALESCE(ap.display_name, mp.full_name) AS display_name,
      COALESCE(mp.primary_level, sp.primary_level) AS primary_level,
      COALESCE(mp.maths_pathway, sp.maths_pathway) AS pathway
      FROM users u
      LEFT JOIN teacher_accounts t ON t.uid = u.uid AND t.revoked_at IS NULL
      LEFT JOIN account_profiles ap ON ap.uid = u.uid
      LEFT JOIN medhora_profiles mp ON mp.uid = u.uid
      LEFT JOIN student_profiles sp ON sp.uid = u.uid
      ORDER BY COALESCE(ap.display_name, mp.full_name, u.uid)`,
    args: [],
  });
  return result.rows.map((rawRow) => accountFromRow(rawRow as Record<string, unknown>));
}

export async function updateAccount(db: AccountDb, params: UpdateAccountParams): Promise<UpdateAccountResult> {
  const hasRole = params.role !== undefined;
  const hasEnabled = params.enabled !== undefined;
  if (!hasRole && !hasEnabled) {
    return { ok: false, status: 400, error: 'A role or enabled value is required.' };
  }
  if (hasRole && (typeof params.role !== 'string' || !ALLOWED_ROLES.has(params.role))) {
    return { ok: false, status: 400, error: 'Role must be student, guardian, teacher or admin.' };
  }

  const target = await loadAccount(db, params.targetUid);
  if (!target) return { ok: false, status: 404, error: 'Account not found.' };

  const enabledValue = hasEnabled
    ? (params.enabled === true || params.enabled === 1 ? 1 : 0)
    : target.enabled;
  const roleValue = hasRole ? String(params.role) : target.role;
  const teacherValue = roleValue === 'teacher';
  const storedRoleValue = teacherValue ? 'student' : roleValue;

  if (params.targetUid === params.actorUid && hasEnabled && enabledValue === 0) {
    return { ok: false, status: 403, error: 'You cannot disable your own account.' };
  }

  const targetWasActiveAdmin = target.role === 'admin' && target.enabled === 1;
  const removesAdmin = targetWasActiveAdmin && (roleValue !== 'admin' || enabledValue === 0);
  if (removesAdmin) {
    const activeAdmins = await countActiveAdmins(db);
    if (activeAdmins <= 1) {
      return { ok: false, status: 403, error: 'The last active administrator cannot be changed.' };
    }
  }

  const changingRole = roleValue !== target.role;
  const changingStoredRole = hasRole && storedRoleValue !== target.storedRole;
  const changingEnabled = enabledValue !== target.enabled;
  const grantingTeacher = hasRole && teacherValue && !target.teacherApproved;
  const revokingTeacher = hasRole && !teacherValue && target.teacherApproved;
  if (!changingRole && !changingStoredRole && !changingEnabled && !grantingTeacher && !revokingTeacher) {
    return { ok: true, status: 200, updated: false, uid: target.uid, role: target.role, enabled: target.enabled };
  }

  const now = new Date().toISOString();
  const statements: { sql: string; args: unknown[] }[] = [];
  if (grantingTeacher) {
    statements.push({
      sql: `INSERT INTO teacher_accounts(uid, approved_by, approved_at, revoked_at)
        VALUES(?, ?, ?, NULL)
        ON CONFLICT(uid) DO UPDATE SET approved_by = excluded.approved_by,
          approved_at = excluded.approved_at, revoked_at = NULL`,
      args: [params.targetUid, params.actorUid, now],
    });
  }
  if (changingStoredRole || changingEnabled) {
    statements.push({
      sql: 'UPDATE users SET role = ?, enabled = ? WHERE uid = ?',
      args: [changingStoredRole ? storedRoleValue : target.storedRole, enabledValue, params.targetUid],
    });
  }
  if (revokingTeacher) {
    statements.push({
      sql: 'UPDATE teacher_accounts SET revoked_at = ? WHERE uid = ? AND revoked_at IS NULL',
      args: [now, params.targetUid],
    });
  }
  if (db.batch) {
    await db.batch(statements as never, 'write');
  } else {
    for (const statement of statements) {
      await db.execute({ sql: statement.sql, args: statement.args as never });
    }
  }

  await db.execute({
    sql: `INSERT INTO review_events(id, topic_id, question_id, uid, action, details, at)
      VALUES(?, ?, NULL, ?, 'account_change', ?, ?)`,
    args: [
      crypto.randomUUID(),
      params.targetUid,
      params.actorUid,
      JSON.stringify({
        targetUid: params.targetUid,
        displayName: target.displayName,
        fromRole: target.role,
        toRole: roleValue,
        fromStoredRole: target.storedRole,
        toStoredRole: storedRoleValue,
        fromEnabled: target.enabled,
        toEnabled: enabledValue,
        teacherApproved: grantingTeacher ? true : revokingTeacher ? false : target.teacherApproved,
      }),
      now,
    ],
  });

  return { ok: true, status: 200, updated: true, uid: params.targetUid, role: roleValue, enabled: enabledValue };
}
