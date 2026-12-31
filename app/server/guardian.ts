import type { Ctx } from './audit';
import { recordAudit } from './audit';
import type { AuthUser } from './auth';
import { loadStudent, type StudentRow } from './auth';
import {
  activeLinkForGuardian,
  activeShareCode,
  consentSummary,
  linkGuardianToStudent,
  recordConsent,
  type ConsentScope,
} from './consent';
import { bool, optionalText } from './db/database';
import { ApiError, forbidden, invalidInput, notFound } from './errors';
import { newId, opaqueRef } from './ids';
import { progressForStudent, type ProgressItem } from './learning';

export interface ChildSummary {
  studentId: string;
  displayName: string;
  level: string;
  consent: { practice: boolean; tutor: boolean };
  shareCode: string | null;
  progress: ProgressItem[];
}

export function guardianChildren(ctx: Ctx, guardianUserId: string): ChildSummary[] {
  const rows = ctx.db.all(
    "SELECT student_id FROM guardian_links WHERE guardian_user_id = ? AND status = 'active' ORDER BY created_at",
    [guardianUserId],
  );
  const children: ChildSummary[] = [];
  for (const row of rows) {
    const student = loadStudent(ctx, String(row.student_id));
    if (!student) continue;
    children.push({
      studentId: student.id,
      displayName: student.displayName,
      level: student.level,
      consent: consentSummary(ctx, student.id),
      shareCode: activeShareCode(ctx, student.id),
      progress: progressForStudent(ctx, student.id),
    });
  }
  return children;
}

export function linkChild(ctx: Ctx, guardianUserId: string, code: string): { studentId: string } {
  const trimmed = code.trim().toUpperCase();
  if (trimmed.length < 6 || trimmed.length > 12) {
    throw invalidInput('Please check the code and try again.');
  }
  let linked: { studentId: string };
  try {
    linked = linkGuardianToStudent(ctx, guardianUserId, trimmed);
  } catch {
    throw new ApiError(404, 'not_found', 'That code has already been used or does not exist.');
  }
  recordAudit(ctx, guardianUserId, 'guardian.linked', opaqueRef(linked.studentId));
  return linked;
}

function requireOwnChild(ctx: Ctx, guardianUserId: string, studentId: string): StudentRow {
  const link = activeLinkForGuardian(ctx, guardianUserId, studentId);
  if (!link) throw notFound();
  const student = loadStudent(ctx, studentId);
  if (!student) throw notFound();
  return student;
}

export function setConsent(
  ctx: Ctx,
  guardianUserId: string,
  studentId: string,
  scope: ConsentScope,
  action: 'grant' | 'withdraw',
): { consent: { practice: boolean; tutor: boolean } } {
  if (scope !== 'practice' && scope !== 'all' && scope !== 'tutor') throw invalidInput('Unknown consent.');
  if (action !== 'grant' && action !== 'withdraw') throw invalidInput('Unknown consent action.');
  requireOwnChild(ctx, guardianUserId, studentId);
  recordConsent(ctx, guardianUserId, studentId, scope, action);
  recordAudit(ctx, guardianUserId, `consent.${action}`, `${scope}:${opaqueRef(studentId)}`);
  return { consent: consentSummary(ctx, studentId) };
}

export interface ChildExport {
  generatedAt: string;
  child: { studentId: string; displayName: string; level: string };
  guardians: { guardianUserId: string; status: string; linkedAt: string }[];
  consents: Record<string, unknown>[];
  attempts: Record<string, unknown>[];
  mastery: Record<string, unknown>[];
  tutorExchanges: Record<string, unknown>[];
  dataRequests: Record<string, unknown>[];
}

/** Only that child's data, and only for a guardian linked to that child. */
export function buildExport(ctx: Ctx, guardianUserId: string, studentId: string): ChildExport {
  const student = requireOwnChild(ctx, guardianUserId, studentId);
  const at = ctx.clock().toISOString();
  const document: ChildExport = {
    generatedAt: at,
    child: { studentId: student.id, displayName: student.displayName, level: student.level },
    guardians: ctx.db
      .all('SELECT guardian_user_id, status, created_at FROM guardian_links WHERE student_id = ?', [
        studentId,
      ])
      .map((row) => ({
        guardianUserId: String(row.guardian_user_id),
        status: String(row.status),
        linkedAt: String(row.created_at),
      })),
    consents: ctx.db
      .all('SELECT scope, status, granted_at, withdrawn_at, created_at FROM consents WHERE student_id = ? ORDER BY created_at', [
        studentId,
      ])
      .map((row) => ({ ...row })),
    attempts: ctx.db
      .all(
        'SELECT question_id, objective_id, given_answer, correct, at, session_type, mode, hints_used FROM attempts WHERE student_id = ? ORDER BY at',
        [studentId],
      )
      .map((row) => ({ ...row, correct: bool(row.correct) })),
    mastery: ctx.db
      .all(
        'SELECT objective_id, level, state, evidence_count, last_seen, next_review_at FROM mastery WHERE student_id = ?',
        [studentId],
      )
      .map((row) => ({ ...row })),
    tutorExchanges: ctx.db
      .all('SELECT question_id, prompt, reply, at FROM tutor_exchanges WHERE student_id = ? ORDER BY at', [
        studentId,
      ])
      .map((row) => ({ ...row })),
    dataRequests: ctx.db
      .all('SELECT type, status, created_at, completed_at FROM data_requests WHERE student_id = ? ORDER BY created_at', [
        studentId,
      ])
      .map((row) => ({ ...row })),
  };
  ctx.db.run(
    'INSERT INTO data_requests (id, type, student_id, guardian_user_id, status, created_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [newId('req'), 'export', studentId, guardianUserId, 'completed', at, at],
  );
  recordAudit(ctx, guardianUserId, 'student.exported', opaqueRef(studentId));
  return document;
}

export interface DeleteResult {
  deleted: boolean;
  message: string;
}

/**
 * Removes the child's records from every store that holds them, then leaves one
 * audit line with no child data. Audit lines themselves are never removed.
 */
export function deleteChild(
  ctx: Ctx,
  guardianUserId: string,
  studentId: string,
  confirm: boolean,
): DeleteResult {
  if (confirm !== true) throw invalidInput('Please confirm that you want to delete this account.');
  const student = requireOwnChild(ctx, guardianUserId, studentId);
  const at = ctx.clock().toISOString();
  const ref = opaqueRef(studentId);

  ctx.db.run(
    'INSERT INTO data_requests (id, type, student_id, guardian_user_id, status, created_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [newId('req'), 'delete', studentId, guardianUserId, 'completed', at, at],
  );

  ctx.db.run('DELETE FROM tutor_exchanges WHERE student_id = ?', [studentId]);
  ctx.db.run('DELETE FROM attempts WHERE student_id = ?', [studentId]);
  ctx.db.run('DELETE FROM processed_attempts WHERE student_id = ?', [studentId]);
  ctx.db.run('DELETE FROM mastery WHERE student_id = ?', [studentId]);
  ctx.db.run('DELETE FROM consents WHERE student_id = ?', [studentId]);
  ctx.db.run('DELETE FROM link_codes WHERE student_id = ?', [studentId]);
  ctx.db.run('DELETE FROM guardian_links WHERE student_id = ?', [studentId]);
  ctx.db.run('DELETE FROM data_requests WHERE student_id = ?', [studentId]);
  ctx.db.run('DELETE FROM sessions WHERE user_id = ?', [student.userId]);
  ctx.db.run('DELETE FROM students WHERE id = ?', [studentId]);
  ctx.db.run('DELETE FROM users WHERE id = ?', [student.userId]);

  recordAudit(ctx, guardianUserId, 'student.deleted', ref);
  return { deleted: true, message: 'The account and its practice history have been deleted.' };
}

export function requestExport(
  ctx: Ctx,
  guardianUserId: string,
  studentId: string,
): ChildExport {
  return buildExport(ctx, guardianUserId, studentId);
}

export function requireGuardian(user: AuthUser): AuthUser {
  if (user.role !== 'guardian') throw forbidden();
  return user;
}

export function linkedShareCode(ctx: Ctx, studentId: string): string | null {
  return optionalText(activeShareCode(ctx, studentId));
}
