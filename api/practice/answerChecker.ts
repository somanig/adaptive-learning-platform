import type { AnswerChecker, CheckableQuestion } from './ports';
import { evaluateDeterministicAnswer, type MathEvaluationOutcome } from './mathEvaluator';

function numericValue(value: string): number | null {
  const normalized = value.trim().toLowerCase().replace(/,/g, '');
  if (!normalized) return null;
  if (normalized.includes('/')) {
    const parts = normalized.split('/');
    if (parts.length !== 2) return null;
    const numerator = Number(parts[0]);
    const denominator = Number(parts[1]);
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return null;
    return numerator / denominator;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Full prototype evaluator path, including skip, exact-choice, ratio and rational rules. */
export function evaluatePracticeAnswer(
  question: CheckableQuestion,
  response: string,
  skipped = false,
): MathEvaluationOutcome {
  if (question.evaluator) return evaluateDeterministicAnswer(response, question.evaluator, skipped);
  if (skipped) {
    return {
      outcome: 'skipped', score: 0, normalizedValue: '',
      feedback: 'No problem — skipping is always fine. We will keep this idea open for when you are ready.',
      expectedDisplay: question.answer,
    };
  }
  if (!response.trim()) {
    return {
      outcome: 'invalid_format', score: 0, normalizedValue: '',
      feedback: 'Please enter an answer, or choose to skip for now.',
      expectedDisplay: question.answer,
    };
  }
  const correct = checkAnswer(question, response);
  return {
    outcome: correct ? 'correct' : 'incorrect', score: correct ? 1 : 0,
    normalizedValue: response.trim(), feedback: correct
      ? 'That value is mathematically equivalent and accurate.'
      : 'Not quite yet. Let us check the working step calmly.',
    expectedDisplay: question.answer,
  };
}

/** Preserves MEDHORA's numeric/fraction and multiple-choice answer comparison. */
export function checkAnswer(question: CheckableQuestion, response: string): boolean {
  if (question.evaluator) return evaluateDeterministicAnswer(response, question.evaluator).outcome === 'correct';
  if (question.format === 'multiple_choice') {
    return response.trim().toLowerCase() === question.answer.trim().toLowerCase();
  }
  const expected = numericValue(question.answer);
  const actual = numericValue(response);
  return expected !== null && actual !== null && Math.abs(expected - actual) < 1e-6;
}
export const defaultAnswerChecker: AnswerChecker = {
  check: checkAnswer,
  evaluate: evaluatePracticeAnswer,
};
