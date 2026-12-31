import type { Database as D1Database } from './database';
import { getReviewQueue, listTopicReleaseGates } from './reviewRelease';

export const ADMIN_ROLES = ['student', 'guardian', 'reviewer', 'admin'] as const;
export type AdminRole = typeof ADMIN_ROLES[number];

export interface AdminUserRow {
  uid: string;
  role: AdminRole;
  enabled: number;
  email: string | null;
  enrollmentStatus: string | null;
}

export interface AdminAuditEntry {
  id: string;
  source: 'release' | 'review';
  at: string;
  actorUid: string;
  actorEmail: string | null;
  action: string;
  topicId: string | null;
  questionId: string | null;
  reason: string;
}

export interface AdminReleaseGate {
  id: string;
  title: string;
  pathway: string;
  questionCount: number;
  approvedCount: number;
  missingCount: number;
  released: boolean;
  canRelease: boolean;
  reasons: string[];
}

export interface AdminOverview {
  users: { total: number; enabled: number; byRole: Record<string, number> };
  pendingEnrollments: number;
  topics: { total: number; released: number };
  questions: { total: number };
  signoffs: { total: number; signedOff: number; missing: number };
  activity: {
    attempts: number;
    lastAnswerAt: string | null;
    reviewEvents: number;
    recentDaily: Array<{ day: string; requests: number; errors: number }>;
  };
  releaseGates: AdminReleaseGate[];
  audit: AdminAuditEntry[];
}

export type AdminQuestionStatus = 'waiting' | 'approved' | 'changed' | 'rejected';

export interface AdminQuestionItem {
  id: string;
  ordinal: number;
  text: string;
  status: AdminQuestionStatus;
  contentHash: string;
  reviewPass: number;
  checksPassed: boolean;
  changedAfterApproval: boolean;
  signoff: {
    decision: string;
    comment: string;
    reviewerUid: string;
    createdAt: string;
    reviewPass: number;
  } | null;
}

export interface AdminQuestionTopic {
  id: string;
  title: string;
  pathway: string;
  released: boolean;
  canRelease: boolean;
  reasons: string[];
  pendingChange: boolean;
  questions: AdminQuestionItem[];
}

export interface AdminQuestions {
  topics: AdminQuestionTopic[];
  waitingCount: number;
  totalCount: number;
}

export interface AdminUserUpdate {
  role?: unknown;
  enabled?: unknown;
}

export interface AdminUserUpdateResult {
  ok: boolean;
  status: number;
  error?: string;
  user?: AdminUserRow;
}

function parseDetails(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Plain-English reason for an audit row. Release rows carry a note; review rows carry JSON details. */
function auditReason(action: string, note: string | null, detailsJson: string | null): string {
  const noteText = text(note);
  if (noteText) return noteText;
  const details = parseDetails(detailsJson);
  const comment = text(details.comment);
  const detailNote = text(details.note);
  if (detailNote) return detailNote;
  if (action === 'review') {
    const dimension = text(details.dimension);
    const decision = text(details.decision);
    return [dimension, decision].filter(Boolean).join(': ') + (comment ? ' — ' + comment : '');
  }
  if (action === 'signoff') {
    const decision = text(details.decision);
    return decision + (comment ? ' — ' + comment : '');
  }
  if (action === 'publish') {
    const digest = text(details.digest);
    return digest ? 'Published revision ' + digest : '';
  }
  return '';
}

async function loadAudit(db: D1Database, limit: number): Promise<AdminAuditEntry[]> {
  const [releaseRows, reviewRows] = await Promise.all([
    db.prepare(`SELECT ra.id,ra.action,ra.topic_id,ra.actor_uid,ra.acted_at,ra.note,ra.details_json,
        e.email AS actor_email
      FROM release_audit ra LEFT JOIN enrollment_requests e ON e.uid=ra.actor_uid
      ORDER BY ra.acted_at DESC, ra.id DESC LIMIT ?`).bind(limit).all<{
        id: string; action: string; topic_id: string | null; actor_uid: string;
        acted_at: string; note: string | null; details_json: string | null; actor_email: string | null;
      }>(),
    db.prepare(`SELECT re.id,re.action,re.topic_id,re.question_id,re.uid AS actor_uid,re.at,re.details,
        e.email AS actor_email
      FROM review_events re LEFT JOIN enrollment_requests e ON e.uid=re.uid
      ORDER BY re.at DESC, re.id DESC LIMIT ?`).bind(limit).all<{
        id: string; action: string; topic_id: string | null; question_id: string | null;
        actor_uid: string; at: string; details: string | null; actor_email: string | null;
      }>(),
  ]);
  const entries: AdminAuditEntry[] = [
    ...releaseRows.results.map((row) => ({
      id: 'release:' + row.id,
      source: 'release' as const,
      at: row.acted_at,
      actorUid: row.actor_uid,
      actorEmail: row.actor_email,
      action: row.action,
      topicId: row.topic_id,
      questionId: null,
      reason: auditReason(row.action, row.note, row.details_json),
    })),
    ...reviewRows.results.map((row) => ({
      id: 'review:' + row.id,
      source: 'review' as const,
      at: row.at,
      actorUid: row.actor_uid,
      actorEmail: row.actor_email,
      action: row.action,
      topicId: row.topic_id,
      questionId: row.question_id,
      reason: auditReason(row.action, null, row.details),
    })),
  ];
  entries.sort((a, b) => (a.at === b.at ? a.id.localeCompare(b.id) : a.at < b.at ? 1 : -1));
  return entries.slice(0, limit);
}

/** Read-only admin overview. Sign-off counts come from the same release gate used for release. */
export async function getAdminOverview(db: D1Database): Promise<AdminOverview> {
  const [roleRows, pending, topicRow, questionRow, attemptRow, reviewEventRow, dailyRows, gates] = await Promise.all([
    db.prepare(`SELECT role, count(*) AS total, sum(enabled) AS enabled FROM users GROUP BY role`).all<{
      role: string; total: number; enabled: number | null;
    }>(),
    db.prepare(`SELECT count(*) AS count FROM enrollment_requests WHERE status='pending'`).first<{ count: number }>(),
    db.prepare(`SELECT count(*) AS total,
        sum(CASE WHEN release_digest IS NOT NULL AND release_digest=digest THEN 1 ELSE 0 END) AS released
      FROM topics`).first<{ total: number; released: number | null }>(),
    db.prepare(`SELECT count(*) AS count FROM questions`).first<{ count: number }>(),
    db.prepare(`SELECT count(*) AS count, max(created_at) AS last_answer_at FROM attempts`)
      .first<{ count: number; last_answer_at: string | null }>(),
    db.prepare(`SELECT count(*) AS count FROM review_events`).first<{ count: number }>(),
    db.prepare(`SELECT day,requests,errors FROM ops_daily_counters ORDER BY day DESC LIMIT 7`)
      .all<{ day: string; requests: number; errors: number }>(),
    listTopicReleaseGates(db),
  ]);
  const byRole: Record<string, number> = { student: 0, guardian: 0, reviewer: 0, admin: 0 };
  let userTotal = 0;
  let userEnabled = 0;
  for (const row of roleRows.results) {
    byRole[row.role] = Number(row.total ?? 0);
    userTotal += Number(row.total ?? 0);
    userEnabled += Number(row.enabled ?? 0);
  }
  const releaseGates: AdminReleaseGate[] = gates.map((topic) => ({
    id: topic.id,
    title: topic.title,
    pathway: topic.pathway,
    questionCount: topic.gate.questionCount,
    approvedCount: topic.gate.approvedCount,
    missingCount: Math.max(0, topic.gate.questionCount - topic.gate.approvedCount),
    released: topic.released,
    canRelease: topic.gate.canRelease,
    reasons: topic.gate.reasons,
  }));
  const signoffTotal = releaseGates.reduce((sum, topic) => sum + topic.questionCount, 0);
  const signoffApproved = releaseGates.reduce((sum, topic) => sum + topic.approvedCount, 0);
  const audit = await loadAudit(db, 100);
  return {
    users: { total: userTotal, enabled: userEnabled, byRole },
    pendingEnrollments: Number(pending?.count ?? 0),
    topics: { total: Number(topicRow?.total ?? 0), released: Number(topicRow?.released ?? 0) },
    questions: { total: Number(questionRow?.count ?? 0) },
    signoffs: {
      total: signoffTotal,
      signedOff: signoffApproved,
      missing: Math.max(0, signoffTotal - signoffApproved),
    },
    activity: {
      attempts: Number(attemptRow?.count ?? 0),
      lastAnswerAt: attemptRow?.last_answer_at ?? null,
      reviewEvents: Number(reviewEventRow?.count ?? 0),
      recentDaily: dailyRows.results.map((row) => ({
        day: row.day,
        requests: Number(row.requests ?? 0),
        errors: Number(row.errors ?? 0),
      })),
    },
    releaseGates,
    audit,
  };
}

export async function listAdminUsers(db: D1Database): Promise<AdminUserRow[]> {
  const rows = await db.prepare(`SELECT u.uid,u.role,u.enabled,e.email,e.status AS enrollment_status
    FROM users u LEFT JOIN enrollment_requests e ON e.uid=u.uid
    ORDER BY CASE u.role WHEN 'admin' THEN 0 WHEN 'reviewer' THEN 1 WHEN 'guardian' THEN 2 ELSE 3 END, u.uid
    LIMIT 500`).all<{
      uid: string; role: AdminRole; enabled: number; email: string | null; enrollment_status: string | null;
    }>();
  return rows.results.map((row) => ({
    uid: row.uid,
    role: row.role,
    enabled: Number(row.enabled),
    email: row.email,
    enrollmentStatus: row.enrollment_status,
  }));
}

/**
 * List questions for the Approve questions tab. It reuses the review queue,
 * content hash and gate checks used by the review and release panel.
 */
export async function getAdminQuestions(db: D1Database): Promise<AdminQuestions> {
  const [topics, signedRows] = await Promise.all([
    listTopicReleaseGates(db),
    db.prepare(`SELECT DISTINCT question_id FROM question_signoffs`).all<{ question_id: string }>(),
  ]);
  const everSigned = new Set(signedRows.results.map((row) => row.question_id));
  const result: AdminQuestionTopic[] = [];
  let waitingCount = 0;
  let totalCount = 0;
  for (const topic of topics) {
    const queue = await getReviewQueue(db, topic.id);
    if (!queue) continue;
    let pendingChange = false;
    const questions: AdminQuestionItem[] = queue.questions.map((question) => {
      const signoff = question.signoff;
      const currentHash = Boolean(signoff && signoff.content_hash === question.contentHash);
      let status: AdminQuestionStatus;
      if (signoff && currentHash && signoff.decision === 'approved') status = 'approved';
      else if (signoff && currentHash && signoff.decision === 'rejected') status = 'rejected';
      else if (signoff || everSigned.has(question.id)) status = 'changed';
      else status = 'waiting';
      // A prior sign-off exists but the current review pass has no matching sign-off.
      const changedAfterApproval = status === 'changed'
        && (Boolean(signoff) && !currentHash || !signoff);
      if (changedAfterApproval) pendingChange = true;
      if (status !== 'approved') waitingCount += 1;
      totalCount += 1;
      return {
        id: question.id,
        ordinal: question.ordinal,
        text: question.text,
        status,
        contentHash: question.contentHash,
        reviewPass: question.reviewPass,
        checksPassed: question.checks.every((check) => check.passed),
        changedAfterApproval,
        signoff: signoff
          ? {
              decision: signoff.decision,
              comment: signoff.comment,
              reviewerUid: signoff.reviewer_uid,
              createdAt: signoff.created_at,
              reviewPass: signoff.review_pass,
            }
          : null,
      };
    });
    result.push({
      id: topic.id,
      title: topic.title,
      pathway: topic.pathway,
      released: topic.released,
      canRelease: queue.gate.canRelease,
      reasons: queue.gate.reasons,
      pendingChange,
      questions,
    });
  }
  return { topics: result, waitingCount, totalCount };
}

/**
 * Change a role or enable/disable an account. The caller must already be a
 * verified, enabled admin. The update repeats the admin check in SQL and
 * refuses to remove the last enabled administrator.
 */
export async function updateAdminUser(
  db: D1Database,
  actorUid: string,
  targetUid: string,
  input: AdminUserUpdate,
): Promise<AdminUserUpdateResult> {
  const hasRole = input.role !== undefined;
  const hasEnabled = input.enabled !== undefined;
  if (!hasRole && !hasEnabled) {
    return { ok: false, status: 400, error: 'Choose a role or an account status to change.' };
  }
  let nextRole: AdminRole | undefined;
  if (hasRole) {
    if (typeof input.role !== 'string' || !(ADMIN_ROLES as readonly string[]).includes(input.role)) {
      return { ok: false, status: 400, error: 'Role must be student, guardian, reviewer or admin.' };
    }
    nextRole = input.role as AdminRole;
  }
  let nextEnabled: number | undefined;
  if (hasEnabled) {
    if (typeof input.enabled !== 'boolean') {
      return { ok: false, status: 400, error: 'Account status must be true or false.' };
    }
    nextEnabled = input.enabled ? 1 : 0;
  }
  if (targetUid === actorUid) {
    return { ok: false, status: 409, error: 'You cannot change your own role or access.' };
  }
  const target = await db.prepare('SELECT uid,role,enabled FROM users WHERE uid=?')
    .bind(targetUid).first<{ uid: string; role: AdminRole; enabled: number }>();
  if (!target) return { ok: false, status: 404, error: 'Account not found.' };
  const role = nextRole ?? target.role;
  const enabled = nextEnabled ?? Number(target.enabled);
  if (target.role === 'admin' && Number(target.enabled) === 1 && (role !== 'admin' || enabled !== 1)) {
    const others = await db.prepare(`SELECT count(*) AS count FROM users
      WHERE role='admin' AND enabled=1 AND uid<>?`).bind(targetUid).first<{ count: number }>();
    if (Number(others?.count ?? 0) === 0) {
      return { ok: false, status: 409, error: 'At least one enabled administrator is required.' };
    }
  }
  const saved = await db.prepare(`UPDATE users SET role=?,enabled=? WHERE uid=?
      AND EXISTS(SELECT 1 FROM users WHERE uid=? AND role='admin' AND enabled=1)
      RETURNING uid`).bind(role, enabled, targetUid, actorUid).first<{ uid: string }>();
  if (!saved) return { ok: false, status: 403, error: 'Administrator access required.' };
  const row = await db.prepare(`SELECT u.uid,u.role,u.enabled,e.email,e.status AS enrollment_status
    FROM users u LEFT JOIN enrollment_requests e ON e.uid=u.uid WHERE u.uid=?`)
    .bind(targetUid).first<{
      uid: string; role: AdminRole; enabled: number; email: string | null; enrollment_status: string | null;
    }>();
  return {
    ok: true,
    status: 200,
    user: row
      ? { uid: row.uid, role: row.role, enabled: Number(row.enabled), email: row.email, enrollmentStatus: row.enrollment_status }
      : { uid: targetUid, role, enabled, email: null, enrollmentStatus: null },
  };
}
