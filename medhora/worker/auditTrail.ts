import type { Client } from '@libsql/client/web';

// The admin change history: role, link, release and report changes, answered as
// one list with the acting adult and the time. Rows are written next to the change
// they describe, in the same batch, so a change without its audit line cannot happen.

export const AUDIT_KINDS = ['role', 'link', 'release', 'report'] as const;
export type AuditKind = (typeof AUDIT_KINDS)[number];

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const DETAIL_KEYS = ['role', 'status', 'scope', 'topicId', 'questionId', 'batchId', 'linkId', 'count', 'reason'] as const;
const SAFE_VALUE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;
const LONG_DIGITS = /\d{6,}/;
const ACTION = /^[a-z]+\.[a-z]+(\.[a-z]+)*$/;
const CURSOR = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?Z?$/;

const RELEASE_UNION = `SELECT id, kind, action, actor_uid, subject_id, details_json, created_at FROM audit_trail
  UNION ALL
  SELECT id, 'release' AS kind,
         CASE action WHEN 'withdraw' THEN 'release.withdrawn' ELSE 'release.released' END AS action,
         actor_uid, topic_id AS subject_id, details_json, acted_at AS created_at
  FROM release_audit`;

export type AuditEntry = {
  kind: AuditKind;
  action: string;
  actorUid: string;
  subjectId?: string | null;
  details?: Record<string, unknown>;
  at?: string;
};

export type AuditStatement = { sql: string; args: (string | null)[] };

export type AuditRow = {
  id: string;
  kind: AuditKind;
  action: string;
  actorUid: string;
  actorName: string | null;
  subjectId: string | null;
  subjectLabel: string | null;
  details: Record<string, string | number | boolean>;
  at: string;
};

export type AuditPage = { entries: AuditRow[]; nextBefore: string | null };

function cleanDetails(details: Record<string, unknown> = {}): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  for (const key of DETAIL_KEYS) {
    const value = details[key];
    if (value === undefined) continue;
    // A small whole number is a count or an index. A long digit string could be a
    // phone number or a date of birth, so it is refused.
    if (typeof value === 'number' && Number.isInteger(value) && Math.abs(value) < 1_000_000) clean[key] = value;
    else if (typeof value === 'boolean') clean[key] = value;
    else if (typeof value === 'string' && SAFE_VALUE.test(value) && !value.includes('@') && !LONG_DIGITS.test(value)) clean[key] = value;
  }
  return clean;
}

function requireReference(value: string | null | undefined, field: string): string | null {
  if (value === undefined || value === null) return null;
  if (value.length === 0 || value.length > 128 || value.includes('@')) {
    throw new Error(`${field} must be a short reference, not a person.`);
  }
  return value;
}

export function auditStatement(entry: AuditEntry): AuditStatement {
  if (!AUDIT_KINDS.includes(entry.kind)) throw new Error('Unknown audit kind.');
  if (!ACTION.test(entry.action) || entry.action.length > 80) throw new Error('Audit action must be a code such as role.approved.');
  const actor = requireReference(entry.actorUid, 'actorUid');
  if (!actor) throw new Error('An audit row needs an actor.');
  return {
    sql: `INSERT INTO audit_trail (id, kind, action, actor_uid, subject_id, details_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [
      crypto.randomUUID(),
      entry.kind,
      entry.action,
      actor,
      requireReference(entry.subjectId, 'subjectId'),
      JSON.stringify(cleanDetails(entry.details)),
      entry.at ?? new Date().toISOString(),
    ],
  };
}

export async function recordAudit(db: Client, entry: AuditEntry): Promise<void> {
  const statement = auditStatement(entry);
  await db.execute({ sql: statement.sql, args: statement.args });
}

function parseLimit(raw: string | null): number {
  if (!raw) return DEFAULT_LIMIT;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) return DEFAULT_LIMIT;
  return Math.min(value, MAX_LIMIT);
}

function parseKind(raw: string | null): AuditKind | null | 'bad' {
  if (raw === null || raw === '') return null;
  return (AUDIT_KINDS as readonly string[]).includes(raw) ? (raw as AuditKind) : 'bad';
}

function parseCursor(raw: string | null): string | null | 'bad' {
  if (raw === null || raw === '') return null;
  if (!CURSOR.test(raw)) return 'bad';
  return raw.replace(' ', 'T').replace(/Z?$/, 'Z');
}

function readDetails(value: unknown): Record<string, string | number | boolean> {
  if (typeof value !== 'string') return {};
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return cleanDetails(parsed as Record<string, unknown>);
  } catch {
    return {};
  }
}

export async function listAuditTrail(
  db: Client,
  options: { kind?: AuditKind | null; limit?: number; before?: string | null } = {},
): Promise<AuditPage> {
  const kind = options.kind ?? null;
  const limit = Math.min(Math.max(options.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (kind) {
    where.push('a.kind = ?');
    args.push(kind);
  }
  if (options.before) {
    where.push('a.created_at < ?');
    args.push(options.before);
  }
  args.push(limit + 1);

  const result = await db.execute({
    sql: `SELECT a.id, a.kind, a.action, a.actor_uid, mp.full_name AS actor_name,
                 a.subject_id, t.objective_id AS subject_label, a.details_json, a.created_at
          FROM (${RELEASE_UNION}) a
          LEFT JOIN medhora_profiles mp ON mp.uid = a.actor_uid
          LEFT JOIN topics t ON a.kind = 'release' AND t.id = a.subject_id
          ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
          ORDER BY a.created_at DESC, a.id DESC
          LIMIT ?`,
    args: args as never,
  });

  const rows = result.rows.slice(0, limit);
  const entries: AuditRow[] = rows.map((row) => ({
    id: String(row.id),
    kind: String(row.kind) as AuditKind,
    action: String(row.action),
    actorUid: String(row.actor_uid),
    actorName: row.actor_name === null || row.actor_name === undefined ? null : String(row.actor_name),
    subjectId: row.subject_id === null || row.subject_id === undefined ? null : String(row.subject_id),
    subjectLabel: row.subject_label === null || row.subject_label === undefined ? null : String(row.subject_label),
    details: readDetails(row.details_json),
    at: String(row.created_at),
  }));

  const last = entries[entries.length - 1];
  return {
    entries,
    nextBefore: result.rows.length > limit && last ? last.at : null,
  };
}

export async function handleAuditQuery(
  db: Client,
  url: URL,
): Promise<{ status: number; body: unknown }> {
  const kind = parseKind(url.searchParams.get('kind'));
  if (kind === 'bad') {
    return { status: 400, body: { error: `kind must be one of ${AUDIT_KINDS.join(', ')}.` } };
  }
  const before = parseCursor(url.searchParams.get('before'));
  if (before === 'bad') {
    return { status: 400, body: { error: 'before must be a timestamp from a previous page.' } };
  }
  const page = await listAuditTrail(db, { kind, limit: parseLimit(url.searchParams.get('limit')), before });
  return { status: 200, body: page };
}
