import { isValidId, nowIso, newId, type AdminWriteOptions } from './clock';
import type { AdminActor, AdminStore, AuditLine, AuditReader } from './ports';
import { requireAdminActor } from './roles';

const ACTION_PATTERN = /^[a-z0-9_.-]{3,80}$/;

export interface AuditInput {
  actor?: unknown;
  action?: unknown;
  target?: unknown;
  at?: unknown;
}

export interface AuditViewResult {
  ok: boolean;
  status: 200 | 400 | 403;
  error?: string;
  lines?: AuditLine[];
}

/**
 * Keep only the four safe audit fields. Extra keys such as answer, name,
 * email, age or learner data are dropped, as in api/shared/audit.ts.
 */
export function toSafeAuditLine(input: AuditInput, fallbackId: string): AuditLine | null {
  if (typeof input.action !== 'string' || !ACTION_PATTERN.test(input.action)) return null;
  let actor: string | null = null;
  if (input.actor !== undefined && input.actor !== null) {
    if (typeof input.actor !== 'string' || !input.actor.trim() || input.actor.length > 120) return null;
    actor = input.actor.trim();
  }
  let target: string | null = null;
  if (input.target !== undefined && input.target !== null) {
    if (typeof input.target !== 'string' || !input.target.trim() || input.target.length > 160) return null;
    target = input.target.trim();
  }
  const at = typeof input.at === 'string' && input.at.trim() ? input.at : new Date().toISOString();
  return { id: fallbackId, actor, action: input.action, target, at };
}

/** Runtime projection for store rows: only the four safe fields survive. */
export function projectAuditLine(raw: unknown): AuditLine | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const fallbackId = typeof record.id === 'string' && record.id ? record.id : 'audit';
  const line = toSafeAuditLine(
    { actor: record.actor, action: record.action, target: record.target, at: record.at },
    fallbackId,
  );
  if (!line) return null;
  if (!isValidId(line.id)) return { ...line, id: 'audit' };
  return line;
}

export function createAuditLine(
  input: { actor: string | null; action: string; target: string | null; at: string },
  options: AdminWriteOptions = {},
): AuditLine {
  const line = toSafeAuditLine(input, newId(options));
  if (!line) throw new Error('Invalid audit line.');
  return line;
}

export async function appendAuditLine(
  store: AdminStore,
  input: { actor: string | null; action: string; target: string | null },
  options: AdminWriteOptions = {},
): Promise<AuditLine> {
  const line = createAuditLine(
    { ...input, at: nowIso(options) },
    options,
  );
  await store.appendAudit(line);
  return line;
}

export interface AuditViewOptions {
  limit?: number;
}

/** Admin-only audit view. Returns no answers, names, emails, ages or learner data. */
export async function readAuditView(
  reader: AuditReader,
  actor: AdminActor | null | undefined,
  options: AuditViewOptions = {},
): Promise<AuditViewResult> {
  const guard = requireAdminActor(actor);
  if (!guard.ok) return { ok: false, status: 403, error: guard.error };

  let limit = 50;
  if (options.limit !== undefined) {
    if (!Number.isInteger(options.limit) || options.limit < 1 || options.limit > 200) {
      return { ok: false, status: 400, error: 'Limit must be a whole number from 1 to 200.' };
    }
    limit = options.limit;
  }

  const rows = await reader.listAudit(limit);
  const lines: AuditLine[] = [];
  for (const row of rows) {
    const safe = projectAuditLine(row);
    if (safe) lines.push(safe);
  }
  return { ok: true, status: 200, lines };
}
