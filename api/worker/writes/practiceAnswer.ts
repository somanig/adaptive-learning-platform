import { requirePracticeConsent } from '../../guardian';
import {
  recordAttempt,
  startSession,
  type CheckableQuestion,
  type RecordAttemptInput,
} from '../../practice';
import { AppError, asRecord, requireEnum, requireNonEmptyString } from '../../shared';
import type { WorkerDeps } from '../deps';

// MEDHORA sends the question it is showing with the answer. The unified Worker
// has no server-side question table yet, so it checks that same question object
// and stores the attempt through api/practice.
const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const QUESTION_FORMATS = ['numeric', 'multiple_choice'] as const;

export interface PracticeAnswerReply {
  outcome: 'correct' | 'incorrect' | 'skipped';
  correctAnswer: string;
  steps: string[];
  duplicate: boolean;
}

function requireId(value: unknown, field: string): string {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) {
    throw new AppError('bad_request', `${field} is required.`);
  }
  return value;
}

function parseQuestion(value: unknown): CheckableQuestion {
  const question = asRecord(value, 'question');
  let steps: readonly string[] | undefined;
  if (question.steps !== undefined) {
    if (!Array.isArray(question.steps) || question.steps.some((step) => typeof step !== 'string')) {
      throw new AppError('bad_request', 'question.steps must be text steps.');
    }
    steps = question.steps.map((step) => String(step));
  }
  return {
    text: requireNonEmptyString(question.text, 'question.text'),
    answer: requireNonEmptyString(question.answer, 'question.answer'),
    format: requireEnum(question.format, QUESTION_FORMATS, 'question.format'),
    ...(steps !== undefined ? { steps } : {}),
  };
}

function sessionIdFor(attemptId: string): string {
  const candidate = `answer-${attemptId}`;
  return candidate.length <= 128 ? candidate : attemptId;
}

export async function answerPracticeQuestion(
  deps: WorkerDeps,
  learnerId: string,
  body: Record<string, unknown>,
): Promise<PracticeAnswerReply> {
  const attemptId = requireId(body.attemptId, 'attemptId');
  const curriculumId = requireId(body.curriculumId ?? body.objectiveId, 'curriculumId');
  if (typeof body.answer !== 'string' || body.answer.length > 500) {
    throw new AppError('bad_request', 'answer is required.');
  }
  const question = parseQuestion(body.question);
  await requirePracticeConsent(deps.guardianStore, learnerId);
  const sessionId = sessionIdFor(attemptId);
  const clock = deps.now ?? (() => new Date());
  let session = await deps.practiceStore.getSession(sessionId);
  if (!session) {
    session = await startSession(
      deps.practiceStore,
      { id: sessionId, learnerId, kind: 'practice', objectiveId: curriculumId },
      clock,
    );
  }
  if (session.learnerId !== learnerId) {
    throw new AppError('forbidden', 'This practice question belongs to another account.');
  }
  if (session.objectiveId !== curriculumId) {
    throw new AppError('bad_request', 'The practice question is outside this session.');
  }
  const input: RecordAttemptInput = {
    attemptId,
    sessionId,
    learnerId,
    objectiveId: curriculumId,
    generatedItemId: attemptId,
    question,
    response: body.answer,
    at: clock().toISOString(),
  };
  try {
    const result = await recordAttempt(deps.practiceStore, deps.answerChecker, input);
    return {
      outcome: result.outcome,
      correctAnswer: result.correctAnswer,
      steps: [...result.steps],
      duplicate: result.duplicate,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('bad_request', 'This answer could not be saved.');
  }
}
