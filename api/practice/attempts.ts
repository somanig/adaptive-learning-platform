import type {
  AnswerChecker,
  AttemptOutcome,
  AttemptRecord,
  CheckableQuestion,
  PracticeStore,
} from './ports';

export type RecordAttemptInput = {
  attemptId: string;
  sessionId: string;
  learnerId: string;
  itemId: string;
  objectiveId: string;
  question: CheckableQuestion;
  response: string;
  skipped?: boolean;
  timeMs?: number;
  hintsUsed?: number;
  misconceptionCode?: string | null;
  at?: string;
};

export type RecordAttemptResult = {
  outcome: AttemptOutcome;
  correct: boolean;
  correctAnswer: string;
  steps: string[];
  duplicate: boolean;
  attempt: AttemptRecord;
};

export async function recordAttempt(
  store: PracticeStore,
  checker: AnswerChecker,
  input: RecordAttemptInput,
): Promise<RecordAttemptResult> {
  const existing = await store.getAttempt(input.attemptId);
  if (existing) {
    return {
      outcome: existing.outcome,
      correct: existing.correct,
      correctAnswer: input.question.answer,
      steps: input.question.steps ?? [],
      duplicate: true,
      attempt: existing,
    };
  }

  const at = input.at ?? new Date().toISOString();
  const correct = input.skipped ? false : checker.check(input.question, input.response);
  const outcome: AttemptOutcome = input.skipped ? 'skipped' : correct ? 'correct' : 'incorrect';
  const misconceptionCode = !correct && input.misconceptionCode ? input.misconceptionCode : null;

  const attempt: AttemptRecord = {
    id: input.attemptId,
    sessionId: input.sessionId,
    learnerId: input.learnerId,
    itemId: input.itemId,
    response: input.response,
    correct,
    outcome,
    timeMs: input.timeMs ?? 0,
    hintsUsed: input.hintsUsed ?? 0,
    misconceptionCode,
    at,
  };

  await store.saveAttempt(attempt);

  if (misconceptionCode) {
    await store.saveMisconceptionEvent({
      id: crypto.randomUUID(),
      learnerId: input.learnerId,
      objectiveId: input.objectiveId,
      code: misconceptionCode,
      attemptId: attempt.id,
      at,
    });
  }

  return {
    outcome,
    correct,
    correctAnswer: input.question.answer,
    steps: input.question.steps ?? [],
    duplicate: false,
    attempt,
  };
}
