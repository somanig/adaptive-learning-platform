import type { Ctx } from './audit';
import type { StudentRow } from './auth';
import { optionalText } from './db/database';
import { FLAGS, isFlagOn } from './flags';
import { linkCode as makeLinkCode, newId } from './ids';

export type ConsentScope = 'practice' | 'all' | 'tutor';
export type ConsentCapability = 'practice' | 'tutor';

export type BlockedReason = 'no_link' | 'no_consent' | 'consent_withdrawn' | 'flag_off';

export interface GateResult {
  allowed: boolean;
  reason: BlockedReason | null;
  title: string;
  message: string;
  nextStep: string;
}

export interface LinkRow {
  id: string;
  guardianUserId: string;
  studentId: string;
  status: string;
}

export function activeLinkForStudent(ctx: Ctx, studentId: string): LinkRow | null {
  const row = ctx.db.get(
    "SELECT id, guardian_user_id, student_id, status FROM guardian_links WHERE student_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1",
    [studentId],
  );
  if (!row) return null;
  return {
    id: String(row.id),
    guardianUserId: String(row.guardian_user_id),
    studentId: String(row.student_id),
    status: String(row.status),
  };
}

export function activeLinkForGuardian(
  ctx: Ctx,
  guardianUserId: string,
  studentId: string,
): LinkRow | null {
  const row = ctx.db.get(
    "SELECT id, guardian_user_id, student_id, status FROM guardian_links WHERE student_id = ? AND guardian_user_id = ? AND status = 'active'",
    [studentId, guardianUserId],
  );
  if (!row) return null;
  return {
    id: String(row.id),
    guardianUserId: String(row.guardian_user_id),
    studentId: String(row.student_id),
    status: String(row.status),
  };
}

function latestConsentStatus(ctx: Ctx, studentId: string, scope: ConsentScope): string | null {
  const row = ctx.db.get(
    'SELECT status FROM consents WHERE student_id = ? AND scope = ? ORDER BY created_at DESC, rowid DESC LIMIT 1',
    [studentId, scope],
  );
  return row ? String(row.status) : null;
}

export function capabilityGranted(
  ctx: Ctx,
  studentId: string,
  capability: ConsentCapability,
): boolean {
  const scopes: ConsentScope[] = capability === 'tutor' ? ['tutor', 'all'] : ['practice', 'all'];
  return scopes.some((scope) => latestConsentStatus(ctx, studentId, scope) === 'granted');
}

export function everWithdrawn(ctx: Ctx, studentId: string): boolean {
  const row = ctx.db.get(
    "SELECT id FROM consents WHERE student_id = ? AND status = 'withdrawn' LIMIT 1",
    [studentId],
  );
  return row !== null;
}

/** The code a student shows a grown-up. One code at a time, used once. */
export function activeShareCode(ctx: Ctx, studentId: string): string | null {
  const row = ctx.db.get(
    "SELECT code FROM link_codes WHERE student_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1",
    [studentId],
  );
  return row ? String(row.code) : null;
}

export function ensureShareCode(ctx: Ctx, studentId: string): string {
  const existing = activeShareCode(ctx, studentId);
  if (existing) return existing;
  const code = makeLinkCode();
  ctx.db.run('INSERT INTO link_codes (id, student_id, code, status, created_at) VALUES (?, ?, ?, ?, ?)', [
    newId('lnk'),
    studentId,
    code,
    'active',
    ctx.clock().toISOString(),
  ]);
  return code;
}

export function findActiveCode(ctx: Ctx, code: string): { id: string; studentId: string } | null {
  const row = ctx.db.get("SELECT id, student_id FROM link_codes WHERE code = ? AND status = 'active'", [
    code.trim().toUpperCase(),
  ]);
  if (!row) return null;
  return { id: String(row.id), studentId: String(row.student_id) };
}

export function linkGuardianToStudent(
  ctx: Ctx,
  guardianUserId: string,
  code: string,
): { studentId: string } {
  const found = findActiveCode(ctx, code);
  if (!found) throw new Error('code_not_found');
  const at = ctx.clock().toISOString();
  const existing = ctx.db.get(
    'SELECT id FROM guardian_links WHERE guardian_user_id = ? AND student_id = ?',
    [guardianUserId, found.studentId],
  );
  if (existing) {
    ctx.db.run("UPDATE guardian_links SET status = 'active', revoked_at = NULL WHERE id = ?", [
      String(existing.id),
    ]);
  } else {
    ctx.db.run(
      'INSERT INTO guardian_links (id, guardian_user_id, student_id, status, created_at) VALUES (?, ?, ?, ?, ?)',
      [newId('glk'), guardianUserId, found.studentId, 'active', at],
    );
  }
  ctx.db.run("UPDATE link_codes SET status = 'used', used_at = ? WHERE id = ?", [at, found.id]);
  return { studentId: found.studentId };
}

export function recordConsent(
  ctx: Ctx,
  guardianUserId: string,
  studentId: string,
  scope: ConsentScope,
  action: 'grant' | 'withdraw',
): void {
  const at = ctx.clock().toISOString();
  const scopes: ConsentScope[] =
    action === 'grant'
      ? [scope]
      : scope === 'tutor'
        ? ['tutor', 'all']
        : ['practice', 'all'];
  for (const target of scopes) {
    if (action === 'withdraw' && latestConsentStatus(ctx, studentId, target) !== 'granted') continue;
    ctx.db.run(
      `INSERT INTO consents (id, student_id, guardian_user_id, scope, status, granted_at, withdrawn_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newId('con'),
        studentId,
        guardianUserId,
        target,
        action === 'grant' ? 'granted' : 'withdrawn',
        action === 'grant' ? at : null,
        action === 'withdraw' ? at : null,
        at,
      ],
    );
  }
}

export function consentSummary(
  ctx: Ctx,
  studentId: string,
): { practice: boolean; tutor: boolean } {
  return {
    practice: capabilityGranted(ctx, studentId, 'practice'),
    tutor: capabilityGranted(ctx, studentId, 'tutor'),
  };
}

/**
 * The consent gate. A student with no active link or no active consent gets a
 * blocked result with the next step, and the practice routes refuse.
 */
export function evaluatePracticeGate(ctx: Ctx, student: StudentRow): GateResult {
  const link = activeLinkForStudent(ctx, student.id);
  if (!link) {
    return {
      allowed: false,
      reason: 'no_link',
      title: 'A grown-up needs to link your account',
      message: 'Your practice opens once a grown-up has linked your account.',
      nextStep: `Share this code with your grown-up: ${ensureShareCode(ctx, student.id)}`,
    };
  }
  if (!capabilityGranted(ctx, student.id, 'practice')) {
    const withdrawn = everWithdrawn(ctx, student.id);
    return {
      allowed: false,
      reason: withdrawn ? 'consent_withdrawn' : 'no_consent',
      title: 'Waiting for your grown-up',
      message: withdrawn
        ? 'A grown-up has paused practice for now.'
        : 'Your grown-up needs to say yes before practice can start.',
      nextStep: 'Ask your grown-up to open the family area and give permission.',
    };
  }
  if (!isFlagOn(ctx, FLAGS.studentPractice)) {
    return {
      allowed: false,
      reason: 'flag_off',
      title: 'Practice is not open yet',
      message: 'Practice for this class is switched off at the moment.',
      nextStep: 'Please try again later.',
    };
  }
  return {
    allowed: true,
    reason: null,
    title: 'Ready to practise',
    message: '',
    nextStep: '',
  };
}

export function optionalShareCode(ctx: Ctx, studentId: string): string | null {
  return optionalText(activeShareCode(ctx, studentId));
}
