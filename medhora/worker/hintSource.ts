// TASK-056. One small hint for a wrong answer, behind the tutor's off flag.
//
// The tutor module (api/tutor) stays off unless the `tutor.enabled` flag is on.
// When it is off, a missing flag row, a missing table or a failed call, the hint
// is the one the step feedback module worked out from the stored question. No
// provider is called and nothing leaves the Worker.

import type { Client } from '@libsql/client/web';
import { askTutor } from '../../api/tutor/service';
import { parseValue, type StepFeedback, type StepFeedbackQuestion } from '../shared/stepFeedback';
import { buildTutorDeps, pseudonymousKey, readTutorFlag } from './tutorWiring';

// tursoTutorStore and tursoTutorLimiter are re-exported because doubts.ts reads them
// from this module; they live in tutorWiring.ts with the rest of the wiring.
export {
  MAX_TUTOR_CALLS_PER_DAY as MAX_HINTS_PER_DAY, TUTOR_FLAG_KEY, pseudonymousKey, readTutorFlag,
  tursoTutorLimiter, tursoTutorStore,
} from './tutorWiring';

export type HintSource = 'stored' | 'tutor';

export type PracticeHint = {
  hint: string;
  source: HintSource;
};

const HINT_MAX_CHARS = 240;

export function hintLeaksAnswer(text: string, answer: string): boolean {
  const trimmedAnswer = answer.trim();
  if (!trimmedAnswer) return false;
  const answerValue = parseValue(trimmedAnswer);
  if (answerValue === null) return text.toLowerCase().includes(trimmedAnswer.toLowerCase());
  const tokens = text.replace(/,/g, '').match(/-?\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?/g) ?? [];
  return tokens.some((token) => {
    const value = parseValue(token);
    return value !== null && Math.abs(value - answerValue) < 1e-6;
  });
}

export type PracticeHintRequest = {
  uid: string;
  attemptId: string;
  question: StepFeedbackQuestion;
  stepFeedback: StepFeedback;
};

// The stored hint is the default. The tutor can replace it only when the flag is
// on, its own leak guard passes, and the call was delivered and logged.
export async function readPracticeHint(db: Client, request: PracticeHintRequest): Promise<PracticeHint> {
  const stored: PracticeHint = { hint: request.stepFeedback.hint, source: 'stored' };
  if (!(await readTutorFlag(db))) return stored;

  try {
    const response = await askTutor(buildTutorDeps(db), {
      requestId: request.attemptId,
      callerKey: await pseudonymousKey(request.uid),
      intent: 'hint',
      hintLevel: 1,
      question: {
        questionId: request.attemptId,
        prompt: request.question.text,
        canonicalAnswer: request.question.answer,
        hintLadder: { L1: request.stepFeedback.hint },
      },
      learnerMessage: '',
    });
    if (response.status !== 'delivered') return stored;
    const text = response.text.trim();
    if (!text || hintLeaksAnswer(text, request.question.answer)) return stored;
    return { hint: text.slice(0, HINT_MAX_CHARS), source: 'tutor' };
  } catch {
    return stored;
  }
}
