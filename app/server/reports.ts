import type { Ctx } from './audit';
import type { StudentRow } from './auth';
import { questionById } from './content';
import { ApiError, invalidInput, notFound } from './errors';
import { dayKey, newId, sha256 } from './ids';
import { requireGate } from './practice';

export const REPORT_REASONS = [
  'unclear_question',
  'wrong_answer',
  'typo',
  'picture_missing',
  'too_hard',
  'other',
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_LABELS: Readonly<Record<ReportReason, string>> = {
  unclear_question: 'I did not understand the question',
  wrong_answer: 'I think the answer is wrong',
  typo: 'There is a spelling mistake',
  picture_missing: 'A picture is missing',
  too_hard: 'This is too hard for me',
  other: 'Something else',
};

export interface ReportResult {
  created: boolean;
  message: string;
}

/**
 * One tap, fixed reasons, no free text. The dedupe key is a hash of student,
 * question and day, so the queue can spot a repeat without keeping any child
 * identity.
 */
export function reportQuestion(
  ctx: Ctx,
  student: StudentRow,
  questionId: string,
  reason: string,
): ReportResult {
  requireGate(ctx, student);
  if (!(REPORT_REASONS as readonly string[]).includes(reason)) {
    throw invalidInput('Please pick a reason from the list.');
  }
  const question = questionById(ctx, questionId);
  if (!question) throw notFound();
  if (question.level !== student.level) throw new ApiError(404, 'not_found', 'We could not find that.');

  const now = ctx.clock();
  const dedupeKey = sha256(`${student.id}|${questionId}|${dayKey(now)}`);
  const existing = ctx.db.get('SELECT id FROM question_reports WHERE dedupe_key = ?', [dedupeKey]);
  if (existing) {
    return { created: false, message: 'Thanks — we already have your report for this question today.' };
  }
  ctx.db.run(
    'INSERT INTO question_reports (id, question_id, reason, dedupe_key, at, status) VALUES (?, ?, ?, ?, ?, ?)',
    [newId('rpt'), questionId, reason, dedupeKey, now.toISOString(), 'open'],
  );
  return { created: true, message: 'Thank you. A reviewer will look at this question.' };
}
