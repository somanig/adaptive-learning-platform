import type { Client } from '@libsql/client/web';

type AccountDb = Pick<Client, 'execute'>;

export interface AccountRow {
  uid: string;
  role: string;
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

const ALLOWED_ROLES = new Set(['student', 'guardian', 'admin']);

async function loadAccount(db: AccountDb, uid: string): Promise<AccountRow | null> {
  const result = await db.execute({
    sql: `SELECT u.uid AS uid, u.role AS role, u.enabled AS enabled,
      COALESCE(ap.display_name, mp.full_name) AS display_name,
      COALESCE(mp.primary_level, sp.primary_level) AS primary_level,
      COALESCE(mp.maths_pathway, sp.maths_pathway) AS pathway
      FROM users u
      LEFT JOIN account_profiles ap ON ap.uid = u.uid
      LEFT JOIN medhora_profiles mp ON mp.uid = u.uid
      LEFT JOIN student_profiles sp ON sp.uid = u.uid
      WHERE u.uid = ?`,
    args: [uid],
  });
  const row = result.rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    uid: String(row.uid),
    role: String(row.role),
    enabled: Number(row.enabled) === 1 ? 1 : 0,
    displayName: row.display_name === null || row.display_name === undefined ? null : String(row.display_name),
    primaryLevel: row.primary_level === null || row.primary_level === undefined ? null : Number(row.primary_level),
    pathway: row.pathway === null || row.pathway === undefined ? null : String(row.pathway),
  };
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
    sql: `SELECT u.uid AS uid, u.role AS role, u.enabled AS enabled,
      COALESCE(ap.display_name, mp.full_name) AS display_name,
      COALESCE(mp.primary_level, sp.primary_level) AS primary_level,
      COALESCE(mp.maths_pathway, sp.maths_pathway) AS pathway
      FROM users u
      LEFT JOIN account_profiles ap ON ap.uid = u.uid
      LEFT JOIN medhora_profiles mp ON mp.uid = u.uid
      LEFT JOIN student_profiles sp ON sp.uid = u.uid
      ORDER BY COALESCE(ap.display_name, mp.full_name, u.uid)`,
    args: [],
  });
  return result.rows.map((rawRow) => {
    const row = rawRow as Record<string, unknown>;
    return {
      uid: String(row.uid),
      role: String(row.role),
      enabled: Number(row.enabled) === 1 ? 1 : 0,
      displayName: row.display_name === null || row.display_name === undefined ? null : String(row.display_name),
      primaryLevel: row.primary_level === null || row.primary_level === undefined ? null : Number(row.primary_level),
      pathway: row.pathway === null || row.pathway === undefined ? null : String(row.pathway),
    };
  });
}

export async function updateAccount(db: AccountDb, params: UpdateAccountParams): Promise<UpdateAccountResult> {
  const hasRole = params.role !== undefined;
  const hasEnabled = params.enabled !== undefined;
  if (!hasRole && !hasEnabled) {
    return { ok: false, status: 400, error: 'A role or enabled value is required.' };
  }
  if (hasRole && (typeof params.role !== 'string' || !ALLOWED_ROLES.has(params.role))) {
    return { ok: false, status: 400, error: 'Role must be student, guardian or admin.' };
  }

  const target = await loadAccount(db, params.targetUid);
  if (!target) return { ok: false, status: 404, error: 'Account not found.' };

  const enabledValue = hasEnabled
    ? (params.enabled === true || params.enabled === 1 ? 1 : 0)
    : target.enabled;
  const roleValue = hasRole ? String(params.role) : target.role;

  if (params.targetUid === params.actorUid && hasRole) {
    return { ok: false, status: 403, error: 'You cannot change your own role.' };
  }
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
  const changingEnabled = enabledValue !== target.enabled;
  if (!changingRole && !changingEnabled) {
    return { ok: true, status: 200, updated: false, uid: target.uid, role: target.role, enabled: target.enabled };
  }

  await db.execute({
    sql: 'UPDATE users SET role = ?, enabled = ? WHERE uid = ?',
    args: [roleValue, enabledValue, params.targetUid],
  });

  const now = new Date().toISOString();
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
        fromEnabled: target.enabled,
        toEnabled: enabledValue,
      }),
      now,
    ],
  });

  return { ok: true, status: 200, updated: true, uid: params.targetUid, role: roleValue, enabled: enabledValue };
}
