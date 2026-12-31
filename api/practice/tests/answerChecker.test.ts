import assert from 'node:assert/strict';
import test from 'node:test';
import { checkAnswer, evaluatePracticeAnswer } from '../answerChecker';
import type { CheckableQuestion } from '../ports';

test('checks numeric answers, equivalent fractions and multiple choice', () => {
  assert.equal(checkAnswer({ text: 'half', answer: '0.5', format: 'numeric' }, '1/2'), true);
  assert.equal(checkAnswer({ text: 'sum', answer: '12', format: 'numeric' }, '12'), true);
  assert.equal(checkAnswer({ text: 'choice', answer: 'B', format: 'multiple_choice' }, 'b'), true);
  assert.equal(checkAnswer({ text: 'choice', answer: 'B', format: 'multiple_choice' }, 'A'), false);
  assert.equal(checkAnswer({ text: 'sum', answer: '12', format: 'numeric' }, 'eleven'), false);
});
test('handles comma-separated numbers and rejects zero denominators', () => {
  assert.equal(checkAnswer({ text: 'sum', answer: '1,200', format: 'numeric' }, '1200'), true);
  assert.equal(checkAnswer({ text: 'fraction', answer: '1/2', format: 'numeric' }, '2/0'), false);
});
test('deterministic evaluator accepts equivalent fractions and mixed numbers', () => {
  const question: CheckableQuestion = {
    text: 'Write one and a half.', answer: '3/2', format: 'numeric',
    evaluator: {
      evaluatorId: 'fraction-1', evaluatorVersion: '1',
      evaluatorType: 'deterministic_fraction', canonicalAnswer: '3/2',
    },
  };
  assert.equal(evaluatePracticeAnswer(question, '1 1/2').outcome, 'correct');
  assert.equal(evaluatePracticeAnswer(question, '6/4').outcome, 'correct');
  assert.equal(evaluatePracticeAnswer(question, '1.5').outcome, 'correct');
});
test('deterministic evaluator supports percent, currency and unit suffixes', () => {
  const question: CheckableQuestion = {
    text: 'Find half.', answer: '0.5', format: 'numeric',
    evaluator: {
      evaluatorId: 'number-1', evaluatorVersion: '1',
      evaluatorType: 'deterministic_numeric', canonicalAnswer: '0.5',
    },
  };
  assert.equal(evaluatePracticeAnswer(question, '50%').outcome, 'correct');
  assert.equal(evaluatePracticeAnswer(question, '$0.50').outcome, 'correct');
  assert.equal(evaluatePracticeAnswer(question, '0.5 cm').outcome, 'correct');
});
test('exact choice accepts configured equivalent labels only', () => {
  const question: CheckableQuestion = {
    text: 'Select the correct idea.', answer: 'Option A', format: 'multiple_choice',
    evaluator: {
      evaluatorId: 'choice-1', evaluatorVersion: '1',
      evaluatorType: 'exact_choice', canonicalAnswer: 'Option A',
      acceptedEquivalents: ['A'],
    },
  };
  assert.equal(evaluatePracticeAnswer(question, 'a').outcome, 'correct');
  assert.equal(evaluatePracticeAnswer(question, 'Option B').outcome, 'incorrect');
});
test('ratio evaluation respects equivalence and simplification policy', () => {
  const question: CheckableQuestion = {
    text: 'Simplify 2:4.', answer: '1:2', format: 'numeric',
    evaluator: {
      evaluatorId: 'ratio-1', evaluatorVersion: '1',
      evaluatorType: 'deterministic_numeric', canonicalAnswer: '1:2',
    },
  };
  assert.equal(evaluatePracticeAnswer(question, '2 : 4').outcome, 'correct');
  const strict = { ...question, evaluator: { ...question.evaluator!, requireSimplified: true } };
  assert.equal(evaluatePracticeAnswer(strict, '2:4').outcome, 'incorrect');
});
test('invalid, blank and skipped answers retain distinct outcomes', () => {
  const question: CheckableQuestion = {
    text: 'Find three quarters.', answer: '3/4', format: 'numeric',
    evaluator: {
      evaluatorId: 'fraction-2', evaluatorVersion: '1',
      evaluatorType: 'deterministic_fraction', canonicalAnswer: '3/4',
    },
  };
  assert.equal(evaluatePracticeAnswer(question, '').outcome, 'invalid_format');
  assert.equal(evaluatePracticeAnswer(question, 'not a number').outcome, 'invalid_format');
  assert.equal(evaluatePracticeAnswer(question, '', true).outcome, 'skipped');
  assert.equal(evaluatePracticeAnswer(question, '3/4').score, 1);
});
