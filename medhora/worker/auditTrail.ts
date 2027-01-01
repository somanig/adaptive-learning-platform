import type { Client } from '@libsql/client/web';

export type AuditDatabase = Pick<Client, 'execute'>;

/** The four change families an admin follows: who got which role, who is linked, what went live, what was reported. */
export const AUDIT_FAMILIES = ['role', 'link', 'release', 'report'] as const;

export type AuditFamily = (typeof AUDIT_FAMILIES)[number];

export type AuditFamilyFilter = AuditFamily | 'all';

export const AUDIT_TRAIL_DEFAULT_LIMIT = 50;
export const AUDIT_TRAIL_MAX_LIMIT = 200;

/**
 * One change in the admin history. The line holds ids and times only: no name,
 * email, answer, age or other learner data ever reaches the screen.
 */
export type AuditChange = {
  id: string;
  family: AuditFamily;
  action: string;
  actor: string | null;
  target: string | null;
  at: string;
};

export type AuditTrailOptions = {
  family?: AuditFamilyFilter;
  limit?: number;
};

const ACTION_PATTERN = /^[a-z0-9_.-]{3,80}$/;
const FAMILY_PREFIXES: Readonly<Record<AuditFamily, readonly string[]>> = {
  role: ['user.'],
  link: ['guardian.link', 'guardian.consent'],
  release: ['release', 'withdraw', 'publish'],
  report: ['report.'],
};

// Same family rules as api/admin/auditView.ts, so both API surfaces answer the
// same question about the same change.
export function classifyAuditAction(action: string): AuditFamily | null {
  for (const family of AUDIT_FAMILIES) {
    if (FAMILY_PREFIXES[family].some((prefix) => action.startsWith(prefix))) return family;
  }
  return null;
}

export function isAuditFamily(value: unknown): value is AuditFamily {
  return typeof value === 'string' && (AUDIT_FAMILIES as readonly string[]).includes(value);
}

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

// Turso mixes ISO times with SQLite `datetime('now')`, which has no `T` and no
// zone. Both are stored as UTC, so both become ISO text and sort correctly.
function toIsoTime(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  const sqlite = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?$/.test(raw);
  const iso = sqlite ? `${raw.replace(' ', 'T')}Z` : raw;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

function change(
  id: string,
  family: AuditFamily,
  action: string,
  actor: unknown,
  target: unknown,
  at: unknown,
): AuditChange | null {
  const time = toIsoTime(at);
  if (!time || !ACTION_PATTERN.test(action)) return null;
  return { id, family, action, actor: text(actor), target: text(target), at: time };
}

async function roleChanges(db: AuditDatabase, limit: number): Promise<AuditChange[]> {
  const result = await db.execute({
    sql: `SELECT uid, status, decided_by, decided_at FROM enrollment_requests
          WHERE status IN ('approved', 'denied') AND decided_at IS NOT NULL
          ORDER BY decided_at DESC LIMIT ?`,
    args: [limit],
  });
  const changes: AuditChange[] = [];
  for (const row of result.rows) {
    const action = String(row.status) === 'approved' ? 'user.role_assigned' : 'user.role_refused';
    const line = change(`enrollment:${String(row.uid)}`, 'role', action, row.decided_by, row.uid, row.decided_at);
    if (line) changes.push(line);
  }
  return changes;
}

async function linkChanges(db: AuditDatabase, limit: number): Promise<AuditChange[]> {
  const changes: AuditChange[] = [];
  const links = await db.execute({
    sql: `SELECT id, guardian_user_id, learner_id, status, created_at, updated_at FROM guardian_links
          ORDER BY updated_at DESC LIMIT ?`,
    args: [limit],
  });
  for (const row of links.rows) {
    const id = String(row.id);
    const created = change(`link:${id}`, 'link', 'guardian.link_created', row.guardian_user_id, row.learner_id, row.created_at);
    if (created) changes.push(created);
    if (String(row.status) === 'revoked') {
      const revoked = change(`link:${id}:revoked`, 'link', 'guardian.link_revoked', row.guardian_user_id, row.learner_id, row.updated_at);
      if (revoked) changes.push(revoked);
    }
  }
  const consents = await db.execute({
    sql: `SELECT id, guardian_user_id, learner_id, granted_at, withdrawn_at FROM consents
          ORDER BY granted_at DESC LIMIT ?`,
    args: [limit],
  });
  for (const row of consents.rows) {
    const id = String(row.id);
    const granted = change(`consent:${id}`, 'link', 'guardian.consent_granted', row.guardian_user_id, row.learner_id, row.granted_at);
    if (granted) changes.push(granted);
    const withdrawn = change(`consent:${id}:withdrawn`, 'link', 'guardian.consent_withdrawn', row.guardian_user_id, row.learner_id, row.withdrawn_at);
    if (withdrawn) changes.push(withdrawn);
  }
  return changes;
}

async function releaseChanges(db: AuditDatabase, limit: number): Promise<AuditChange[]> {
  const result = await db.execute({
    sql: `SELECT id, action, topic_id, actor_uid, acted_at FROM release_audit
          ORDER BY acted_at DESC LIMIT ?`,
    args: [limit],
  });
  const changes: AuditChange[] = [];
  for (const row of result.rows) {
    const action = String(row.action) === 'withdraw' ? 'withdraw' : 'release';
    const line = change(`release:${String(row.id)}`, 'release', action, row.actor_uid, row.topic_id, row.acted_at);
    if (line) changes.push(line);
  }
  return changes;
}

/**
 * Change history for the admin screen, newest first. Reads only the tables that
 * already keep an actor and a time. Reports (TASK-036, TASK-079) have no store
 * on main yet, so that family is empty rather than guessed at.
 */
export async function readAuditTrail(db: AuditDatabase, options: AuditTrailOptions = {}): Promise<AuditChange[]> {
  const family = options.family ?? 'all';
  const limit = options.limit ?? AUDIT_TRAIL_DEFAULT_LIMIT;
  const scan = family === 'all' ? limit : AUDIT_TRAIL_MAX_LIMIT;

  const collected: AuditChange[] = [];
  if (family === 'all' || family === 'role') collected.push(...await roleChanges(db, scan));
  if (family === 'all' || family === 'link') collected.push(...await linkChanges(db, scan));
  if (family === 'all' || family === 'release') collected.push(...await releaseChanges(db, scan));

  collected.sort((left, right) => right.at.localeCompare(left.at) || right.id.localeCompare(left.id));
  return collected.slice(0, limit);
}
