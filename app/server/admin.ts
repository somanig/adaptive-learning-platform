import type { Ctx } from './audit';
import { listAudit, recordAudit, type AuditRow } from './audit';
import { isRole } from './auth';
import { bool, number } from './db/database';
import { conflict, forbidden, invalidInput, notFound } from './errors';

export interface AdminUserRow {
  id: string;
  role: string;
  displayName: string;
  enabled: boolean;
  isTest: boolean;
  createdAt: string;
}

export interface UserPage {
  items: AdminUserRow[];
  nextCursor: string | null;
}

/** Keyset pagination so the list is stable while accounts change. */
export function adminUsers(ctx: Ctx, limit: number, cursor: string | null): UserPage {
  const size = Math.min(100, Math.max(1, Math.floor(limit)));
  const after = cursor ? cursor.split('|') : null;
  const rows =
    after && after.length === 2
      ? ctx.db.all(
          `SELECT id, role, display_name, enabled, is_test, created_at FROM users
            WHERE (created_at < ? OR (created_at = ? AND id < ?))
            ORDER BY created_at DESC, id DESC LIMIT ?`,
          [after[0], after[0], after[1], size + 1],
        )
      : ctx.db.all(
          'SELECT id, role, display_name, enabled, is_test, created_at FROM users ORDER BY created_at DESC, id DESC LIMIT ?',
          [size + 1],
        );
  const items = rows.slice(0, size).map((row) => ({
    id: String(row.id),
    role: String(row.role),
    displayName: String(row.display_name),
    enabled: bool(row.enabled),
    isTest: bool(row.is_test),
    createdAt: String(row.created_at),
  }));
  const last = items[items.length - 1];
  return {
    items,
    nextCursor: rows.length > size && last ? `${last.createdAt}|${last.id}` : null,
  };
}

function adminCount(ctx: Ctx): number {
  const row = ctx.db.get("SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND enabled = 1");
  return row ? number(row.total) : 0;
}

export function setUserRole(ctx: Ctx, actorUserId: string, userId: string, role: string): void {
  if (!isRole(role)) throw invalidInput('Unknown role.');
  if (userId === actorUserId) throw forbidden();
  const user = ctx.db.get('SELECT id, role FROM users WHERE id = ?', [userId]);
  if (!user) throw notFound();
  if (String(user.role) === role) return;
  if (String(user.role) === 'admin' && adminCount(ctx) <= 1) {
    throw conflict('The last admin cannot change their own access away.');
  }
  ctx.db.run('UPDATE users SET role = ?, updated_at = ? WHERE id = ?', [
    role,
    ctx.clock().toISOString(),
    userId,
  ]);
  recordAudit(ctx, actorUserId, 'user.role_changed', userId);
}

export function setUserEnabled(
  ctx: Ctx,
  actorUserId: string,
  userId: string,
  enabled: boolean,
): void {
  if (userId === actorUserId) throw forbidden();
  const user = ctx.db.get('SELECT id, role FROM users WHERE id = ?', [userId]);
  if (!user) throw notFound();
  if (String(user.role) === 'admin' && !enabled && adminCount(ctx) <= 1) {
    throw conflict('The last admin cannot be switched off.');
  }
  ctx.db.run('UPDATE users SET enabled = ?, updated_at = ? WHERE id = ?', [
    enabled ? 1 : 0,
    ctx.clock().toISOString(),
    userId,
  ]);
  recordAudit(ctx, actorUserId, enabled ? 'user.enabled' : 'user.disabled', userId);
}

export interface DashboardCounts {
  usersByRole: Record<string, number>;
  questionsByStatus: Record<string, number>;
  releasedObjectives: number;
  attemptsToday: number;
  openReports: number;
  activeConsents: number;
  tutorExchanges: number;
}

export function dashboard(ctx: Ctx): DashboardCounts {
  const usersByRole: Record<string, number> = {};
  for (const row of ctx.db.all('SELECT role, COUNT(*) AS total FROM users GROUP BY role')) {
    usersByRole[String(row.role)] = number(row.total);
  }
  const questionsByStatus: Record<string, number> = {};
  for (const row of ctx.db.all('SELECT status, COUNT(*) AS total FROM questions GROUP BY status')) {
    questionsByStatus[String(row.status)] = number(row.total);
  }
  const dayStart = `${ctx.clock().toISOString().slice(0, 10)}T00:00:00.000Z`;
  return {
    usersByRole,
    questionsByStatus,
    releasedObjectives: number(
      ctx.db.get("SELECT COUNT(*) AS total FROM objectives WHERE status = 'released'")?.total,
    ),
    attemptsToday: number(
      ctx.db.get('SELECT COUNT(*) AS total FROM attempts WHERE at >= ?', [dayStart])?.total,
    ),
    openReports: number(
      ctx.db.get("SELECT COUNT(*) AS total FROM question_reports WHERE status = 'open'")?.total,
    ),
    activeConsents: number(
      ctx.db.get("SELECT COUNT(*) AS total FROM consents WHERE status = 'granted'")?.total,
    ),
    tutorExchanges: number(ctx.db.get('SELECT COUNT(*) AS total FROM tutor_exchanges')?.total),
  };
}

export interface AuditViewRow {
  action: string;
  target: string;
  actor: string;
  at: string;
}

/**
 * Audit view: action, opaque actor id, opaque target and time only. No names,
 * emails, ages, answers or learner data are stored in the audit log at all.
 */
export function auditView(ctx: Ctx, limit: number): AuditViewRow[] {
  return listAudit(ctx, Math.min(200, Math.max(1, limit))).map((row: AuditRow) => ({
    action: row.action,
    target: row.target,
    actor: row.actor,
    at: row.at,
  }));
}
