import type { AnswerChecker, AttemptOutcome, CheckableQuestion, PracticeAttempt, PracticeStore } from './ports';

export interface RecordAttemptInput {
  attemptId: string; sessionId: string; learnerId: string; itemId?: string | null; generatedItemId?: string | null;
  objectiveId: string; question: CheckableQuestion; response: string; skipped?: boolean;
  timeMs?: number; hintsUsed?: number; misconceptionCode?: string | null; practiceMethod?: PracticeAttempt['practiceMethod']; at?: string;
}
export interface RecordAttemptResult {
  outcome: AttemptOutcome; correct: boolean; correctAnswer: string; steps: readonly string[];
  duplicate: boolean; attempt: PracticeAttempt;
}
function requireId(value: string, field: string): void {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(value)) throw new Error('Invalid ' + field + '.');
}
function validate(input: RecordAttemptInput): void {
  requireId(input.attemptId, 'attemptId'); requireId(input.sessionId, 'sessionId');
  requireId(input.learnerId, 'learnerId'); requireId(input.objectiveId, 'objectiveId');
  const hasItem = input.itemId !== undefined && input.itemId !== null;
  const hasGenerated = input.generatedItemId !== undefined && input.generatedItemId !== null;
  if (hasItem === hasGenerated) throw new Error('Provide exactly one of itemId or generatedItemId.');
  if (hasItem) {
    if (typeof input.itemId !== 'string') throw new Error('Invalid itemId.');
    requireId(input.itemId, 'itemId');
  }
  if (hasGenerated) {
    if (typeof input.generatedItemId !== 'string') throw new Error('Invalid generatedItemId.');
    requireId(input.generatedItemId, 'generatedItemId');
  }
  if (!input.question || typeof input.question.text !== 'string' || !input.question.text.trim() ||
      typeof input.question.answer !== 'string' || !input.question.answer.trim() ||
      (input.question.format !== 'numeric' && input.question.format !== 'multiple_choice')) {
    throw new Error('Invalid question for answer checking.');
  }
  if (input.question.steps !== undefined &&
      (!Array.isArray(input.question.steps) || input.question.steps.some((step) => typeof step !== 'string'))) {
    throw new Error('Invalid question steps.');
  }
  if (input.skipped !== undefined && typeof input.skipped !== 'boolean') throw new Error('skipped must be a boolean.');
  if (typeof input.response !== 'string' || input.response.length > 4000) throw new Error('Invalid response.');
  if (!input.skipped && !input.response.trim()) throw new Error('A response is required unless skipped.');
  if (input.timeMs !== undefined && (!Number.isSafeInteger(input.timeMs) || input.timeMs < 0)) throw new Error('timeMs must be a non-negative integer.');
  if (input.hintsUsed !== undefined && (!Number.isSafeInteger(input.hintsUsed) || input.hintsUsed < 0)) throw new Error('hintsUsed must be a non-negative integer.');
  if (input.at !== undefined && !Number.isFinite(Date.parse(input.at))) throw new Error('Invalid attempt timestamp.');
  if (input.misconceptionCode != null && !/^[A-Za-z0-9_.-]{1,100}$/.test(input.misconceptionCode)) throw new Error('Invalid misconception code.');
  const practiceMethods = ['visual', 'guided', 'independent', 'error-detective', 'puzzle', 'real-world', 'two-ways', 'mastery'];
  if (input.practiceMethod !== undefined && !practiceMethods.includes(input.practiceMethod)) throw new Error('Invalid practice method.');
}
function sameAttempt(existing: PracticeAttempt, input: RecordAttemptInput): boolean {
  const expectedMisconception = input.skipped ? null : (existing.correct ? null : input.misconceptionCode ?? null);
  return existing.sessionId === input.sessionId && existing.learnerId === input.learnerId &&
    existing.itemId === (input.itemId ?? null) && existing.generatedItemId === (input.generatedItemId ?? null) &&
    existing.response === input.response && existing.timeMs === (input.timeMs ?? 0) &&
    existing.hintsUsed === (input.hintsUsed ?? 0) && (existing.outcome === 'skipped') === Boolean(input.skipped) &&
    existing.misconceptionCode === expectedMisconception && existing.practiceMethod === input.practiceMethod;
}
async function persistMisconception(store: PracticeStore, attempt: PracticeAttempt, objectiveId: string): Promise<void> {
  if (!attempt.misconceptionCode) return;
  await store.saveMisconceptionEvent({
    id: attempt.id + ':misconception', learnerId: attempt.learnerId, objectiveId,
    code: attempt.misconceptionCode, attemptId: attempt.id, at: attempt.at,
  });
}
function resultFor(attempt: PracticeAttempt, question: CheckableQuestion, duplicate: boolean): RecordAttemptResult {
  return { outcome: attempt.outcome, correct: attempt.correct, correctAnswer: question.answer, steps: question.steps ?? [], duplicate, attempt };
}
export async function recordAttempt(store: PracticeStore, checker: AnswerChecker, input: RecordAttemptInput): Promise<RecordAttemptResult> {
  validate(input);
  const existing = await store.getAttempt(input.attemptId);
  if (existing) {
    const session = await store.getSession(existing.sessionId);
    if (!session || session.learnerId !== input.learnerId || session.objectiveId !== input.objectiveId ||
        !sameAttempt(existing, input)) {
      throw new Error('Attempt id already belongs to a different submission.');
    }
    await persistMisconception(store, existing, input.objectiveId);
    return resultFor(existing, input.question, true);
  }
  const session = await store.getSession(input.sessionId);
  if (!session) throw new Error('Practice session not found.');
  if (session.learnerId !== input.learnerId) throw new Error('Session does not belong to this learner.');
  if (session.endedAt !== null) throw new Error('Practice session has ended.');
  if (session.objectiveId !== input.objectiveId) throw new Error('Attempt objective does not match the session.');
  const evaluation = checker.evaluate?.(input.question, input.response, Boolean(input.skipped));
  if (evaluation?.outcome === 'invalid_format') throw new Error('Answer has invalid format.');
  const correct = input.skipped ? false : evaluation ? evaluation.outcome === 'correct' : checker.check(input.question, input.response);
  const outcome: AttemptOutcome = input.skipped ? 'skipped' : correct ? 'correct' : 'incorrect';
  const attempt: PracticeAttempt = {
    id: input.attemptId, sessionId: input.sessionId, learnerId: input.learnerId,
    itemId: input.itemId ?? null, generatedItemId: input.generatedItemId ?? null,
    response: input.response, correct, outcome, timeMs: input.timeMs ?? 0, hintsUsed: input.hintsUsed ?? 0,
    misconceptionCode: outcome === 'incorrect' ? input.misconceptionCode ?? null : null,
    practiceMethod: input.practiceMethod,
    at: input.at ?? new Date().toISOString(),
  };
  const inserted = await store.createAttemptIfAbsent(attempt);
  if (!inserted) {
    const raced = await store.getAttempt(input.attemptId);
    const racedSession = raced ? await store.getSession(raced.sessionId) : null;
    if (!raced || !racedSession || racedSession.learnerId !== input.learnerId || racedSession.objectiveId !== input.objectiveId || !sameAttempt(raced, input)) {
      throw new Error('Attempt id already belongs to a different submission.');
    }
    await persistMisconception(store, raced, input.objectiveId);
    return resultFor(raced, input.question, true);
  }
  await persistMisconception(store, attempt, input.objectiveId);
  return resultFor(attempt, input.question, false);
}
