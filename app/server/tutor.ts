import type { Ctx } from './audit';
import type { StudentRow } from './auth';
import { capabilityGranted } from './consent';
import { questionById, type QuestionView } from './content';
import { ApiError, notFound } from './errors';
import { FLAGS, isFlagOn } from './flags';
import { newId } from './ids';
import { requireGate } from './practice';

export interface TutorReply {
  reply: string;
  hintLevel: number;
  logged: boolean;
}

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const HANDLE = /\b[A-Za-z0-9._%+-]{3,}@[A-Za-z0-9.-]+\b/g;
const LONG_NUMBER = /\b\d{7,}\b/g;

/**
 * Removes anything that could identify a child before a prompt is used or
 * logged. The maths stays; names, emails and long ids do not.
 */
export function stripPersonalData(text: string): string {
  return text
    .replace(EMAIL, '[removed]')
    .replace(HANDLE, '[removed]')
    .replace(LONG_NUMBER, '[removed]')
    .replace(/my name is\s+\S+/gi, '[removed]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

function hintFor(question: QuestionView, stage: number): string {
  const template = question.templateName ?? '';
  if (template === 'add_unlike_fractions') {
    if (stage === 0) return 'Try making both denominators the same before you add. What number do both bottom numbers fit into?';
    if (stage === 1) return 'Change each fraction to the same denominator, add the top numbers, then simplify.';
    return `Here is the answer: ${question.answer}. Look at how the two fractions became the same denominator first.`;
  }
  if (template === 'times_table_6_to_9') {
    if (stage === 0) return 'Break the number into two easy parts you already know, then add the two answers.';
    if (stage === 1) return 'For example, 7 × 8 is the same as 7 × 5 plus 7 × 3.';
    return `Here is the answer: ${question.answer}.`;
  }
  if (template === 'add_within_20') {
    if (stage === 0) return 'Start at the bigger number and count on from there.';
    if (stage === 1) return 'You can make ten first, then add what is left.';
    return `Here is the answer: ${question.answer}.`;
  }
  if (stage === 0) return 'Read the question again slowly. What is it asking you to find?';
  if (stage === 1) return 'Try writing down what you know first, then the step that comes next.';
  return `Here is the answer: ${question.answer}.`;
}

/**
 * The tutor: off by default, needs its own consent scope, sends a stripped
 * prompt, gives a hint before an answer and logs every exchange.
 */
export function askTutor(
  ctx: Ctx,
  student: StudentRow,
  questionId: string,
  message: string,
): TutorReply {
  if (!isFlagOn(ctx, FLAGS.tutor)) {
    throw new ApiError(403, 'flag_off', 'The helper is not switched on for your class yet.');
  }
  requireGate(ctx, student);
  if (!capabilityGranted(ctx, student.id, 'tutor')) {
    throw new ApiError(
      403,
      'consent_required',
      'A grown-up needs to allow the helper before you can use it.',
    );
  }
  const question = questionById(ctx, questionId);
  if (!question) throw notFound();
  if (question.level !== student.level) throw notFound();

  const attempts = ctx.db.get(
    'SELECT COUNT(*) AS total FROM attempts WHERE student_id = ? AND question_id = ?',
    [student.id, questionId],
  );
  const tries = attempts ? Number(attempts.total) : 0;
  const stage = tries >= 2 ? 2 : tries >= 1 ? 1 : 0;
  const reply = hintFor(question, stage);
  const prompt = stripPersonalData(message);

  ctx.db.run(
    'INSERT INTO tutor_exchanges (id, student_id, question_id, prompt, reply, at) VALUES (?, ?, ?, ?, ?, ?)',
    [newId('tut'), student.id, questionId, prompt, reply, ctx.clock().toISOString()],
  );
  return { reply, hintLevel: stage, logged: true };
}
