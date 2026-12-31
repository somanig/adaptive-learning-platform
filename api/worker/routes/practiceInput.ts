import {
  asRecord,
  AppError,
  optionalString,
  requireBoolean,
  requireEnum,
  requireNonEmptyString,
} from '../../shared';
import type { CheckableQuestion, RecordAttemptInput, SessionKind } from '../../practice';

const SESSION_KINDS: readonly SessionKind[] = ['practice', 'check', 'diagnostic'];
const QUESTION_FORMATS = ['numeric', 'multiple_choice'] as const;

export interface StartSessionBody {
  learnerId: string;
  kind: SessionKind;
  objectiveId: string;
}

// The learner id always comes from the verified identity, never from the body.
export function parseStartSessionBody(
  body: Record<string, unknown>,
  learnerId: string,
): StartSessionBody {
  return {
    learnerId,
    kind: requireEnum(body.kind, SESSION_KINDS, 'kind'),
    objectiveId: requireNonEmptyString(body.objectiveId, 'objectiveId'),
  };
}

function parseQuestion(value: unknown): CheckableQuestion {
  const question = asRecord(value, 'question');
  let steps: readonly string[] | undefined;
  const rawSteps = question.steps;
  if (rawSteps !== undefined) {
    if (!Array.isArray(rawSteps) || rawSteps.some((step) => typeof step !== 'string')) {
      throw new AppError('bad_request', 'question.steps must be text steps.');
    }
    steps = rawSteps.map((step) => String(step));
  }
  return {
    text: requireNonEmptyString(question.text, 'question.text'),
    answer: requireNonEmptyString(question.answer, 'question.answer'),
    format: requireEnum(question.format, QUESTION_FORMATS, 'question.format'),
    ...(steps !== undefined ? { steps } : {}),
  };
}

function parseResponse(value: unknown, skipped: boolean): string {
  if (typeof value !== 'string' || value.length > 4000) {
    throw new AppError('bad_request', 'response must be text of at most 4000 characters.');
  }
  if (!skipped && value.trim() === '') {
    throw new AppError('bad_request', 'response is required unless skipped.');
  }
  return value;
}

function optionalCount(value: unknown, field: string): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new AppError('bad_request', `${field} must be a whole number of 0 or more.`);
  }
  return value;
}

function optionalTimestamp(value: unknown): string | undefined {
  const text = optionalString(value, 'at');
  if (text === null) return undefined;
  if (!Number.isFinite(Date.parse(text))) {
    throw new AppError('bad_request', 'at must be a valid timestamp.');
  }
  return text;
}

function optionalMisconceptionCode(value: unknown): string | null {
  const code = optionalString(value, 'misconceptionCode');
  if (code === null) return null;
  if (!/^[A-Za-z0-9_.-]{1,100}$/.test(code)) {
    throw new AppError('bad_request', 'misconceptionCode must be a short code.');
  }
  return code;
}

export function parseAttemptBody(
  body: Record<string, unknown>,
  learnerId: string,
): RecordAttemptInput {
  const skipped = body.skipped === undefined ? false : requireBoolean(body.skipped, 'skipped');
  const timeMs = optionalCount(body.timeMs, 'timeMs');
  const hintsUsed = optionalCount(body.hintsUsed, 'hintsUsed');
  const at = optionalTimestamp(body.at);
  return {
    attemptId: requireNonEmptyString(body.attemptId, 'attemptId'),
    sessionId: requireNonEmptyString(body.sessionId, 'sessionId'),
    learnerId,
    objectiveId: requireNonEmptyString(body.objectiveId, 'objectiveId'),
    itemId: optionalString(body.itemId, 'itemId'),
    generatedItemId: optionalString(body.generatedItemId, 'generatedItemId'),
    question: parseQuestion(body.question),
    response: parseResponse(body.response, skipped),
    skipped,
    misconceptionCode: optionalMisconceptionCode(body.misconceptionCode),
    ...(timeMs !== undefined ? { timeMs } : {}),
    ...(hintsUsed !== undefined ? { hintsUsed } : {}),
    ...(at !== undefined ? { at } : {}),
  };
}
