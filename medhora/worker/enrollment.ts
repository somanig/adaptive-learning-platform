import type { Client } from '@libsql/client/web';
import { decodeJwt } from 'jose';

export type EnrollmentDatabase = Pick<Client, 'execute' | 'batch'>;

export type EnrollmentResult = { status: number; body: Record<string, unknown> };

type ExistingUser = { role: string; enabled: number };
type BootstrapRow = { email: string | null; claimed_uid: string | null };

const idPattern = /^[A-Za-z0-9_-]{1,128}$/;
const APPROVABLE_ROLES = ['student', 'guardian', 'reviewer', 'teacher'];

export function validId(value: unknown): string | null {
  return typeof value === 'string' && idPattern.test(value) ? value : null;
}

/** Reads the verified email claim from the already verified Firebase token. */
export function verifiedEmailFromToken(token: string): { email: string } | EnrollmentResult {
  let email: unknown;
  try {
    const claims = decodeJwt(token);
    if (claims.email_verified !== true) {
      return { status: 401, body: { error: 'Verify your email first.' } };
    }
    email = claims.email;
  } catch {
    return { status: 401, body: { error: 'Verified email required.' } };
  }
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: 401, body: { error: 'Verified email required.' } };
  }
  return { email: email.trim().toLowerCase() };
}

async function oneRow<T>(db: EnrollmentDatabase, sql: string, args: unknown[] = []): Promise<T | null> {
  const result = await db.execute({ sql, args: args as never });
  return (result.rows[0] ?? null) as unknown as T | null;
}

export async function handleEnrollment(
  db: EnrollmentDatabase,
  uid: string,
  token: string,
  method: 'GET' | 'POST',
): Promise<EnrollmentResult> {
  const emailResult = verifiedEmailFromToken(token);
  if ('status' in emailResult) return emailResult;
  const email = emailResult.email;

  const existing = await oneRow<ExistingUser>(db,
    'SELECT role,enabled FROM users WHERE uid=?', [uid]);
  if (existing) {
    return {
      status: 200,
      body: { status: Number(existing.enabled) === 1 ? 'enrolled' : 'disabled' },
    };
  }

  const bootstrap = await oneRow<BootstrapRow>(db,
    'SELECT email,claimed_uid FROM bootstrap_admin WHERE singleton=1');
  const canBootstrap = Boolean(bootstrap?.email === email && !bootstrap.claimed_uid);

  if (method === 'POST' && canBootstrap) {
    await db.batch([
      {
        sql: `INSERT INTO users(uid,role,enabled) SELECT ?,'admin',1 FROM bootstrap_admin
          WHERE singleton=1 AND email=? AND claimed_uid IS NULL AND NOT EXISTS(SELECT 1 FROM users WHERE role='admin')`,
        args: [uid, email],
      },
      {
        sql: `UPDATE bootstrap_admin SET claimed_uid=?,email=NULL WHERE singleton=1 AND email=?
          AND EXISTS(SELECT 1 FROM users WHERE uid=? AND role='admin')`,
        args: [uid, email, uid],
      },
    ] as never, 'write');
  } else if (method === 'POST') {
    await db.execute({
      sql: `INSERT INTO enrollment_requests(uid,email,status,created_at) VALUES(?,?,'pending',?)
        ON CONFLICT(uid) DO NOTHING`,
      args: [uid, email, new Date().toISOString()],
    });
  }

  const user = await oneRow<{ enabled: number }>(db,
    'SELECT enabled FROM users WHERE uid=?', [uid]);
  const requestRow = await oneRow<{ status: string }>(db,
    'SELECT status FROM enrollment_requests WHERE uid=?', [uid]);
  let status = 'not_requested';
  if (user) status = Number(user.enabled) === 1 ? 'enrolled' : 'disabled';
  else if (requestRow) status = requestRow.status;
  return {
    status: 200,
    body: { status, canBootstrap: canBootstrap && !user },
  };
}

export async function listEnrollmentRequests(db: EnrollmentDatabase): Promise<EnrollmentResult> {
  const result = await db.execute({
    sql: "SELECT uid,email,status,created_at FROM enrollment_requests WHERE status='pending' ORDER BY created_at LIMIT 100",
    args: [],
  });
  return { status: 200, body: { requests: result.rows } };
}

export async function decideEnrollment(
  db: EnrollmentDatabase,
  uid: string,
  body: Record<string, unknown>,
  adminUid: string,
): Promise<EnrollmentResult> {
  const decision = String(body.decision);
  const role = String(body.role);
  if (!['approve', 'deny'].includes(decision) || !APPROVABLE_ROLES.includes(role)) {
    return { status: 400, body: { error: 'Invalid enrollment decision.' } };
  }
  const now = new Date().toISOString();
  const storedRole = role === 'teacher' ? 'student' : role;
  const statements: { sql: string; args: unknown[] }[] = [
    {
      sql: `INSERT INTO users(uid,role,enabled) SELECT uid,?,1 FROM enrollment_requests WHERE uid=? AND status='pending'
        AND ?='approve' AND EXISTS(SELECT 1 FROM users WHERE uid=? AND role='admin' AND enabled=1) ON CONFLICT(uid) DO NOTHING`,
      args: [storedRole, uid, decision, adminUid],
    },
  ];
  if (role === 'teacher') {
    statements.push({
      sql: `INSERT INTO teacher_accounts(uid, approved_by, approved_at, revoked_at)
        SELECT r.uid, ?, ?, NULL FROM enrollment_requests r
        WHERE r.uid = ? AND r.status = 'pending' AND ? = 'approve'
          AND EXISTS(SELECT 1 FROM users WHERE uid = ? AND role = 'admin' AND enabled = 1)
        ON CONFLICT(uid) DO UPDATE SET approved_by = excluded.approved_by,
          approved_at = excluded.approved_at, revoked_at = NULL`,
      args: [adminUid, now, uid, decision, adminUid],
    });
  }
  statements.push({
    sql: `UPDATE enrollment_requests SET status=?,decided_at=?,decided_by=? WHERE uid=? AND status='pending'
      AND EXISTS(SELECT 1 FROM users WHERE uid=? AND role='admin' AND enabled=1) RETURNING uid`,
    args: [decision === 'approve' ? 'approved' : 'denied', now, adminUid, uid, adminUid],
  });
  const results = await db.batch(statements as never, 'write');
  const updateResult = results[results.length - 1];
  if (!updateResult || updateResult.rows.length === 0) {
    return { status: 409, body: { error: 'Request is no longer pending.' } };
  }
  return { status: 200, body: { saved: true } };
}
