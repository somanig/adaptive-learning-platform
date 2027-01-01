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

/** The four change families an admin follows: who got which role, who is linked, what went live, what was reported. */
export const AUDIT_FAMILIES = ['role', 'link', 'release', 'report'] as const;

export type AuditFamily = (typeof AUDIT_FAMILIES)[number];

export type AuditFamilyFilter = AuditFamily | 'all';

const FAMILY_PREFIXES: Readonly<Record<AuditFamily, readonly string[]>> = {
  role: ['user.'],
  link: ['guardian.link', 'guardian.consent'],
  release: ['release', 'withdraw', 'publish'],
  report: ['report.'],
};

export function isAuditFamily(value: unknown): value is AuditFamily {
  return typeof value === 'string' && (AUDIT_FAMILIES as readonly string[]).includes(value);
}

/**
 * Maps an audit action code to its family. Request traffic (`api.request`) has
 * no family, so it never appears in the change history.
 */
export function classifyAuditAction(action: string): AuditFamily | null {
  for (const family of AUDIT_FAMILIES) {
    if (FAMILY_PREFIXES[family].some((prefix) => action.startsWith(prefix))) return family;
  }
  return null;
}

export interface AuditChange {
  id: string;
  family: AuditFamily;
  action: string;
  actor: string | null;
  target: string | null;
  at: string;
}

export interface AuditTrailOptions {
  limit?: number;
  family?: AuditFamilyFilter;
}

export interface AuditTrailResult {
  ok: boolean;
  status: 200 | 400 | 403;
  error?: string;
  changes?: AuditChange[];
}

const MAX_LIMIT = 200;
const DEFAULT_LIMIT = 50;

/** Admin-only change history: one line per role, link, release or report change, newest first. */
export async function readAuditTrail(
  reader: AuditReader,
  actor: AdminActor | null | undefined,
  options: AuditTrailOptions = {},
): Promise<AuditTrailResult> {
  const guard = requireAdminActor(actor);
  if (!guard.ok) return { ok: false, status: 403, error: guard.error };

  let limit = DEFAULT_LIMIT;
  if (options.limit !== undefined) {
    if (!Number.isInteger(options.limit) || options.limit < 1 || options.limit > MAX_LIMIT) {
      return { ok: false, status: 400, error: `Limit must be a whole number from 1 to ${MAX_LIMIT}.` };
    }
    limit = options.limit;
  }

  const family = options.family ?? 'all';
  if (family !== 'all' && !isAuditFamily(family)) {
    return { ok: false, status: 400, error: 'Family must be all, role, link, release or report.' };
  }

  // Every line the Worker writes for a request joins the same log, so the
  // change history always scans the newest MAX_LIMIT lines and only then cuts
  // to the requested size. A quiet family still finds its matches.
  const rows = await reader.listAudit(MAX_LIMIT);
  const changes: AuditChange[] = [];
  for (const row of rows) {
    const line = projectAuditLine(row);
    if (!line) continue;
    const rowFamily = classifyAuditAction(line.action);
    if (!rowFamily) continue;
    if (family !== 'all' && rowFamily !== family) continue;
    changes.push({ id: line.id, family: rowFamily, action: line.action, actor: line.actor, target: line.target, at: line.at });
  }
  changes.sort((left, right) => right.at.localeCompare(left.at) || right.id.localeCompare(left.id));
  return { ok: true, status: 200, changes: changes.slice(0, limit) };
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
