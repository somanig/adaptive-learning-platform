import type { Client } from '@libsql/client/web';

type AuditDb = Pick<Client, 'execute'>;

export type AuditKind = 'account' | 'review' | 'enrollment';

export interface AuditFilters {
  kind?: string;
  actor?: string;
  target?: string;
  from?: string;
  to?: string;
  limit?: number;
}

export interface AuditEntry {
  id: string;
  at: string;
  when: string;
  kind: AuditKind;
  action: string;
  actorUid: string;
  actor: string;
  actorName: string | null;
  actorDisplayName: string | null;
  actorRole: string | null;
  targetUid: string | null;
  targetName: string | null;
  target: string | null;
  topicId: string | null;
  questionId: string | null;
  summary: string;
  what: string;
  message: string;
  details: Record<string, unknown> | null;
  oldValue: string | null;
  old: string | null;
  newValue: string | null;
  new: string | null;
}

function asString(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

function parseDetails(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

function normalizeDayStart(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return trimmed.length === 10 ? `${trimmed}T00:00:00.000Z` : trimmed;
}

function normalizeDayEnd(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return trimmed.length === 10 ? `${trimmed}T23:59:59.999Z` : trimmed;
}

function formatEnabled(value: unknown): string {
  if (value === 1 || value === true) return 'enabled';
  if (value === 0 || value === false) return 'disabled';
  return String(value ?? '');
}

function makeEntry(partial: Omit<AuditEntry, 'when' | 'actor' | 'actorDisplayName' | 'target' | 'old' | 'new' | 'what' | 'message'>): AuditEntry {
  return {
    ...partial,
    when: partial.at,
    actor: partial.actorName ?? partial.actorUid,
    actorDisplayName: partial.actorName,
    target: partial.targetUid ?? partial.topicId,
    old: partial.oldValue,
    new: partial.newValue,
    what: partial.summary,
    message: partial.summary,
  };
}

interface RawRow { [key: string]: unknown }

async function queryRows(db: AuditDb, sql: string, args: unknown[]): Promise<RawRow[]> {
  const result = await db.execute({ sql, args: args as never });
  return result.rows as RawRow[];
}

export async function listAudit(db: AuditDb, filters: AuditFilters = {}): Promise<AuditEntry[]> {
  const kind = filters.kind?.trim() || '';
  const actor = filters.actor?.trim() || '';
  const target = filters.target?.trim() || '';
  const from = normalizeDayStart(filters.from);
  const to = normalizeDayEnd(filters.to);
  const requestedLimit = Math.trunc(filters.limit ?? 50);
  const limit = Math.min(Math.max(Number.isFinite(requestedLimit) ? requestedLimit : 50, 1), 200);
  const fetchLimit = 500;

  const entries: AuditEntry[] = [];

  const wantsReviewEvents = !kind || kind === 'account' || kind === 'review';
  if (wantsReviewEvents) {
    const args: unknown[] = [];
    let sql = `SELECT re.id AS id, re.topic_id AS topic_id, re.question_id AS question_id,
      re.uid AS uid, re.action AS action, re.details AS details, re.at AS at,
      u.role AS actor_role,
      COALESCE(ap.display_name, mp.full_name) AS actor_name
      FROM review_events re
      LEFT JOIN users u ON u.uid = re.uid
      LEFT JOIN account_profiles ap ON ap.uid = re.uid
      LEFT JOIN medhora_profiles mp ON mp.uid = re.uid
      WHERE 1 = 1`;
    if (kind === 'account') sql += " AND re.action = 'account_change'";
    if (kind === 'review') sql += " AND re.action <> 'account_change'";
    if (actor) { sql += ' AND re.uid = ?'; args.push(actor); }
    if (from) { sql += ' AND re.at >= ?'; args.push(from); }
    if (to) { sql += ' AND re.at <= ?'; args.push(to); }
    sql += ' ORDER BY re.at DESC LIMIT ?';
    args.push(fetchLimit);
    const rows = await queryRows(db, sql, args);
    for (const raw of rows) {
      const row = raw as Record<string, unknown>;
      const details = parseDetails(row.details);
      const at = String(row.at);
      const action = String(row.action);
      const actorUid = String(row.uid);
      const actorName = asString(row.actor_name);
      const actorRole = asString(row.actor_role);
      const questionId = asString(row.question_id);
      const topicId = asString(row.topic_id);
      const isAccount = action === 'account_change';

      if (actor && actorUid !== actor) continue;
      if (from && at < from) continue;
      if (to && at > to) continue;

      let recordId: string | null;
      let targetUid: string | null = null;
      let targetName: string | null = null;
      let oldValue: string | null = null;
      let newValue: string | null = null;
      let summary: string;

      if (isAccount) {
        targetUid = asString(details?.targetUid) ?? topicId;
        targetName = asString(details?.displayName);
        const fromRole = asString(details?.fromRole);
        const toRole = asString(details?.toRole);
        const fromEnabled = details?.fromEnabled;
        const toEnabled = details?.toEnabled;
        oldValue = [fromRole ? `role: ${fromRole}` : null, fromEnabled !== undefined ? `status: ${formatEnabled(fromEnabled)}` : null].filter(Boolean).join(', ') || null;
        newValue = [toRole ? `role: ${toRole}` : null, toEnabled !== undefined ? `status: ${formatEnabled(toEnabled)}` : null].filter(Boolean).join(', ') || null;
        const name = targetName || targetUid || 'account';
        summary = `Changed account ${name}: ${oldValue ?? 'no change'} -> ${newValue ?? 'no change'}`.trim();
        recordId = targetUid;
      } else if (action === 'signoff') {
        recordId = questionId ?? topicId;
        const decision = asString(details?.decision) ?? 'signed off';
        newValue = decision;
        summary = `Signed off question ${questionId ?? topicId ?? ''}: ${decision}`.trim();
      } else if (action === 'review') {
        recordId = questionId ?? topicId;
        const decision = asString(details?.decision) ?? 'reviewed';
        newValue = decision;
        const dimension = asString(details?.dimension);
        summary = `Reviewed ${dimension ?? 'question'} ${questionId ?? topicId ?? ''}: ${decision}`.trim();
      } else if (action === 'withdraw') {
        recordId = topicId;
        newValue = 'withdrawn';
        summary = `Withdrew topic ${topicId ?? ''}`.trim();
      } else if (action === 'admin_edit') {
        recordId = questionId ?? topicId;
        newValue = 'updated';
        summary = `Edited question ${questionId ?? topicId ?? ''}`.trim();
      } else {
        recordId = questionId ?? topicId;
        summary = `${action} ${recordId ?? ''}`.trim();
      }

      if (target && isAccount) {
        if (targetUid !== target) continue;
      }
      if (target && !isAccount) {
        continue;
      }

      entries.push(makeEntry({
        id: String(row.id),
        at,
        kind: isAccount ? 'account' : 'review',
        action,
        actorUid,
        actorName,
        actorRole,
        targetUid,
        targetName,
        topicId,
        questionId,
        summary,
        details,
        oldValue,
        newValue,
      }));
    }
  }

  const wantsEnrollment = !kind || kind === 'enrollment';
  if (wantsEnrollment) {
    const args: unknown[] = [];
    let sql = `SELECT er.uid AS uid, er.status AS status, er.created_at AS created_at,
      er.decided_at AS decided_at, er.decided_by AS decided_by,
      u.role AS actor_role,
      COALESCE(ap.display_name, mp.full_name) AS actor_name,
      COALESCE(tp.full_name, sp.display_name) AS target_name
      FROM enrollment_requests er
      LEFT JOIN users u ON u.uid = er.decided_by
      LEFT JOIN account_profiles ap ON ap.uid = er.decided_by
      LEFT JOIN medhora_profiles mp ON mp.uid = er.decided_by
      LEFT JOIN medhora_profiles tp ON tp.uid = er.uid
      LEFT JOIN account_profiles sp ON sp.uid = er.uid
      WHERE er.decided_at IS NOT NULL AND er.status IN ('approved', 'denied')`;
    if (actor) { sql += ' AND er.decided_by = ?'; args.push(actor); }
    if (target) { sql += ' AND er.uid = ?'; args.push(target); }
    if (from) { sql += ' AND er.decided_at >= ?'; args.push(from); }
    if (to) { sql += ' AND er.decided_at <= ?'; args.push(to); }
    sql += ' ORDER BY er.decided_at DESC LIMIT ?';
    args.push(fetchLimit);
    const rows = await queryRows(db, sql, args);
    for (const raw of rows) {
      const row = raw as Record<string, unknown>;
      const at = String(row.decided_at);
      const status = String(row.status);
      const targetUid = String(row.uid);
      const actorUid = String(row.decided_by);
      if (actor && actorUid !== actor) continue;
      if (target && targetUid !== target) continue;
      if (from && at < from) continue;
      if (to && at > to) continue;
      const targetName = asString(row.target_name);
      entries.push(makeEntry({
        id: `enrollment:${targetUid}:${at}`,
        at,
        kind: 'enrollment',
        action: 'enrollment',
        actorUid,
        actorName: asString(row.actor_name),
        actorRole: asString(row.actor_role),
        targetUid,
        targetName,
        topicId: null,
        questionId: null,
        summary: `${status === 'approved' ? 'Approved' : 'Denied'} enrollment for ${targetName || targetUid}`,
        details: { status, requestedAt: asString(row.created_at) },
        oldValue: 'pending',
        newValue: status,
      }));
    }
  }

  if (wantsEnrollment) {
    const args: unknown[] = [];
    let sql = `SELECT c.id AS id, c.learner_id AS learner_id, c.guardian_user_id AS guardian_user_id,
      c.scope AS scope, c.granted_at AS granted_at, c.withdrawn_at AS withdrawn_at,
      u.role AS actor_role,
      COALESCE(ap.display_name, mp.full_name) AS actor_name,
      COALESCE(tp.full_name, sp.display_name) AS target_name
      FROM consents c
      LEFT JOIN users u ON u.uid = c.guardian_user_id
      LEFT JOIN account_profiles ap ON ap.uid = c.guardian_user_id
      LEFT JOIN medhora_profiles mp ON mp.uid = c.guardian_user_id
      LEFT JOIN medhora_profiles tp ON tp.uid = c.learner_id
      LEFT JOIN account_profiles sp ON sp.uid = c.learner_id
      WHERE 1 = 1`;
    if (actor) { sql += ' AND c.guardian_user_id = ?'; args.push(actor); }
    if (target) { sql += ' AND c.learner_id = ?'; args.push(target); }
    const rows = await queryRows(db, sql, args);
    for (const raw of rows) {
      const row = raw as Record<string, unknown>;
      const actorUid = String(row.guardian_user_id);
      const actorName = asString(row.actor_name);
      const actorRole = asString(row.actor_role);
      const targetUid = String(row.learner_id);
      const targetName = asString(row.target_name);
      const scope = asString(row.scope) ?? 'practice';
      const grantedAt = asString(row.granted_at);
      const withdrawnAt = asString(row.withdrawn_at);

      if (grantedAt) {
        const at = grantedAt;
        if ((!from || at >= from) && (!to || at <= to)) {
          entries.push(makeEntry({
            id: `consent:${String(row.id)}:granted`,
            at,
            kind: 'enrollment',
            action: 'consent_granted',
            actorUid,
            actorName,
            actorRole,
            targetUid,
            targetName,
            topicId: null,
            questionId: null,
            summary: `Granted ${scope} consent for ${targetName || targetUid}`,
            details: { scope, consentId: String(row.id) },
            oldValue: null,
            newValue: 'granted',
          }));
        }
      }
      if (withdrawnAt) {
        const at = withdrawnAt;
        if ((!from || at >= from) && (!to || at <= to)) {
          entries.push(makeEntry({
            id: `consent:${String(row.id)}:withdrawn`,
            at,
            kind: 'enrollment',
            action: 'consent_withdrawn',
            actorUid,
            actorName,
            actorRole,
            targetUid,
            targetName,
            topicId: null,
            questionId: null,
            summary: `Withdrew ${scope} consent for ${targetName || targetUid}`,
            details: { scope, consentId: String(row.id) },
            oldValue: 'granted',
            newValue: 'withdrawn',
          }));
        }
      }
    }
  }

  entries.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  return entries.slice(0, limit);
}
