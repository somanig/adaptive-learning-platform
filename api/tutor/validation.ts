// Server-side input checks for the tutor entry. Every check fails closed.

import { MAX_HINT_LEVEL, hintLadderCandidate, fallbackHintFor } from './hints';
import type { HintLevel, TutorAskContext, TutorIntent, TutorQuestion } from './types';

export interface ValidatedContext {
  requestId: string;
  callerKey: string;
  intent: TutorIntent;
  hintLevel: HintLevel;
  question: TutorQuestion;
  learnerMessage: string;
  requestedHintLevel: HintLevel;
  hintLevelClamped: boolean;
}

export type ValidationResult =
  | { ok: true; value: ValidatedContext }
  | { ok: false; reason: string };

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isHintLevel(value: unknown): value is HintLevel {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 4;
}

export function validateAskContext(context: unknown): ValidationResult {
  if (!context || typeof context !== 'object') {
    return { ok: false, reason: 'Context is missing.' };
  }
  const raw = context as Partial<TutorAskContext>;

  if (!nonEmptyString(raw.requestId)) return { ok: false, reason: 'requestId is missing.' };
  if (!nonEmptyString(raw.callerKey)) return { ok: false, reason: 'callerKey is missing.' };
  if (raw.intent !== 'hint' && raw.intent !== 'explain') {
    return { ok: false, reason: 'intent is unknown.' };
  }
  if (!isHintLevel(raw.hintLevel)) return { ok: false, reason: 'hintLevel is invalid.' };

  const question = raw.question;
  if (!question || typeof question !== 'object') {
    return { ok: false, reason: 'question is missing.' };
  }
  if (
    !nonEmptyString(question.questionId) ||
    !nonEmptyString(question.prompt) ||
    !nonEmptyString(question.canonicalAnswer)
  ) {
    return { ok: false, reason: 'question is incomplete.' };
  }
  if (raw.learnerMessage !== undefined && typeof raw.learnerMessage !== 'string') {
    return { ok: false, reason: 'learnerMessage is invalid.' };
  }
  const stemAllowed = question.stemAllowedNumbers;
  if (
    stemAllowed !== undefined &&
    (!Array.isArray(stemAllowed) || stemAllowed.some((n) => typeof n !== 'string'))
  ) {
    return { ok: false, reason: 'stemAllowedNumbers is invalid.' };
  }

  const requested = raw.hintLevel as HintLevel;
  // Hints come before answers: a hint stays at L3 or below. Only an explain
  // request may use the worked example at L4.
  const hintLevel = raw.intent === 'hint' && requested > MAX_HINT_LEVEL ? MAX_HINT_LEVEL : requested;

  return {
    ok: true,
    value: {
      requestId: raw.requestId,
      callerKey: raw.callerKey,
      intent: raw.intent,
      hintLevel,
      question: {
        questionId: question.questionId,
        prompt: question.prompt,
        canonicalAnswer: question.canonicalAnswer,
        stemAllowedNumbers: stemAllowed,
        hintLadder: question.hintLadder,
      },
      learnerMessage: raw.learnerMessage ?? '',
      requestedHintLevel: requested,
      hintLevelClamped: hintLevel !== requested,
    },
  };
}

// True when the question has a hint for this level or the static ladder covers it.
export function hasHintForLevel(question: TutorQuestion, level: HintLevel): boolean {
  return hintLadderCandidate(question, level).trim() !== '' || fallbackHintFor(level).trim() !== '';
}
