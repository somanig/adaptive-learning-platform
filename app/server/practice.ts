import { answersMatch, normaliseAnswer } from './answers';
import type { Ctx } from './audit';
import type { StudentRow } from './auth';
import { evaluatePracticeGate, type GateResult } from './consent';
import { generatePracticeQuestion, pickCheckQuestion, questionById, type QuestionView } from './content';
import { ApiError, conflict, invalidInput, notFound } from './errors';
import { newId } from './ids';
import { peekMastery, recordMasteryForAttempt } from './learning';

export type SessionType = 'practice' | 'check';

export interface NextItem {
  questionId: string;
  stem: string;
  level: string;
  strand: string;
  objectiveId: string;
  objectiveTitle: string;
  mode: 'generated' | 'bank';
  sessionType: SessionType;
}

export function requireGate(ctx: Ctx, student: StudentRow): GateResult {
  const gate = evaluatePracticeGate(ctx, student);
  if (!gate.allowed) {
    throw new ApiError(403, 'consent_required', `${gate.title}. ${gate.nextStep}`.trim());
  }
  return gate;
}

export function nextItem(ctx: Ctx, student: StudentRow, sessionType: SessionType): NextItem {
  requireGate(ctx, student);
  if (sessionType === 'check') {
    const question = pickCheckQuestion(ctx, student.id, student.level);
    if (!question) {
      throw conflict(
        'No checked questions are ready for your level yet. Ask your grown-up to try practice instead.',
      );
    }
    return toItem(question, sessionType);
  }
  const generated = generatePracticeQuestion(ctx, student.level);
  if (!generated) {
    throw conflict('There are no practice questions ready for your level yet.');
  }
  return toItem(generated.question, sessionType);
}

function toItem(question: QuestionView, sessionType: SessionType): NextItem {
  return {
    questionId: question.id,
    stem: question.stem,
    level: question.level,
    strand: question.strand,
    objectiveId: question.objectiveId,
    objectiveTitle: question.objectiveTitle,
    mode: question.source === 'template' ? 'generated' : 'bank',
    sessionType,
  };
}

export interface AnswerInput {
  attemptId: string;
  questionId: string;
  answer: string;
  sessionType: SessionType;
  hintsUsed: number;
}

export interface AnswerOutcome {
  correct: boolean;
  answerShown: string | null;
  feedback: string;
  attemptsOnQuestion: number;
  mastery: {
    state: string;
    label: string;
    nextReviewAt: string | null;
    confirmed: boolean;
  };
}

function attemptsOnQuestion(ctx: Ctx, studentId: string, questionId: string): number {
  const row = ctx.db.get(
    'SELECT COUNT(*) AS total FROM attempts WHERE student_id = ? AND question_id = ?',
    [studentId, questionId],
  );
  return row ? Number(row.total) : 0;
}

function savedOutcome(ctx: Ctx, studentId: string, attemptId: string): AnswerOutcome | null {
  const row = ctx.db.get(
    'SELECT correct, question_id, objective_id, given_answer FROM attempts WHERE student_id = ? AND attempt_id = ?',
    [studentId, attemptId],
  );
  if (!row) return null;
  const question = questionById(ctx, String(row.question_id));
  const mastery = currentMastery(ctx, studentId, String(row.objective_id));
  const correct = Number(row.correct) === 1;
  const tries = attemptsOnQuestion(ctx, studentId, String(row.question_id));
  const showAnswer = !correct && tries >= 2;
  return {
    correct,
    answerShown: showAnswer ? (question?.answer ?? null) : null,
    feedback: correct
      ? 'That is right. Well done.'
      : showAnswer
        ? 'Not this time. The answer is shown below — try the next one.'
        : 'Not quite yet. Try again, or ask for a hint.',
    attemptsOnQuestion: tries,
    mastery,
  };
}

function currentMastery(
  ctx: Ctx,
  studentId: string,
  objectiveId: string,
): AnswerOutcome['mastery'] {
  const peek = peekMastery(ctx, studentId, objectiveId);
  return peek ?? { state: 'not_assessed', label: 'Not explored yet', nextReviewAt: null, confirmed: false };
}

/**
 * Checks the answer on the server, saves the attempt exactly once, and moves
 * mastery through the learning engine rules.
 */
export function submitAnswer(ctx: Ctx, student: StudentRow, input: AnswerInput): AnswerOutcome {
  requireGate(ctx, student);
  if (!input.attemptId || input.attemptId.length > 80) throw invalidInput('Please reload and try again.');
  if (!input.answer || input.answer.length > 120) throw invalidInput('Please type a shorter answer.');
  if (input.sessionType !== 'practice' && input.sessionType !== 'check') {
    throw invalidInput('Unknown session.');
  }

  const duplicate = savedOutcome(ctx, student.id, input.attemptId);
  if (duplicate) return duplicate;

  const question = questionById(ctx, input.questionId);
  if (!question) throw notFound();
  if (question.level !== student.level) throw notFound();
  if (question.status === 'withdrawn') {
    throw conflict('That question has been taken out of use. Here is another one.');
  }
  if (input.sessionType === 'check' && (question.source !== 'bank' || question.status !== 'released')) {
    throw conflict('Checks use reviewed questions only.');
  }

  const correct = answersMatch(normaliseAnswer(input.answer), question.answer);
  const hintsUsed = Math.min(3, Math.max(0, Math.floor(input.hintsUsed)));
  const at = ctx.clock().toISOString();
  const difficulty = question.params?.difficulty ?? 2;

  ctx.db.run(
    `INSERT INTO attempts (id, attempt_id, student_id, question_id, objective_id, given_answer, correct, at, session_type, mode, hints_used, difficulty)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      newId('att'),
      input.attemptId,
      student.id,
      question.id,
      question.objectiveId,
      normaliseAnswer(input.answer).slice(0, 120),
      correct ? 1 : 0,
      at,
      input.sessionType,
      question.source === 'template' ? 'generated' : 'bank',
      hintsUsed,
      difficulty,
    ],
  );
  ctx.db.run('UPDATE questions SET served_count = served_count + 1 WHERE id = ?', [question.id]);

  const mastery = recordMasteryForAttempt(ctx, {
    attemptId: input.attemptId,
    studentId: student.id,
    objectiveId: question.objectiveId,
    level: question.level,
    sessionKind: input.sessionType,
    itemSource: question.source === 'template' ? 'generated' : 'bank',
    itemReleased: question.status === 'released',
    correct,
    hintsUsed,
    difficulty,
    at,
  });

  const tries = attemptsOnQuestion(ctx, student.id, question.id);
  const showAnswer = !correct && tries >= 2;
  return {
    correct,
    answerShown: showAnswer ? question.answer : null,
    feedback: correct
      ? 'That is right. Well done.'
      : showAnswer
        ? 'Not this time. The answer is shown below — try the next one.'
        : 'Not quite yet. Try again, or ask for a hint.',
    attemptsOnQuestion: tries,
    mastery: {
      state: mastery.state,
      label: mastery.label,
      nextReviewAt: mastery.nextReviewAt,
      confirmed: mastery.state === 'demonstrated_independently',
    },
  };
}
