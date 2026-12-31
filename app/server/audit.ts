import type { Database } from './db/database';
import { newId } from './ids';

export interface Ctx {
  db: Database;
  clock: () => Date;
}

export interface AuditRow {
  id: string;
  actor: string;
  action: string;
  target: string;
  at: string;
}

/**
 * One audit line per action. Callers pass opaque ids or `opaqueRef` hashes, so a
 * line never carries a name, email, age, answer or other learner data.
 */
export function recordAudit(ctx: Ctx, actor: string, action: string, target: string): void {
  ctx.db.run('INSERT INTO audit_log (id, actor, action, target, at) VALUES (?, ?, ?, ?, ?)', [
    newId('aud'),
    actor,
    action,
    target,
    ctx.clock().toISOString(),
  ]);
}

export function listAudit(ctx: Ctx, limit: number): AuditRow[] {
  return ctx.db
    .all('SELECT id, actor, action, target, at FROM audit_log ORDER BY at DESC, id DESC LIMIT ?', [
      limit,
    ])
    .map((row) => ({
      id: String(row.id),
      actor: String(row.actor),
      action: String(row.action),
      target: String(row.target),
      at: String(row.at),
    }));
}
