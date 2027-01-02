import assert from 'node:assert/strict';
import test from 'node:test';
import {
  flagQuestionForReview,
  flagTopicQuestions,
  REVIEW_FLAG_SEVERITY,
  reviewHelperQuestionFromRecords,
  type ReviewHelperQuestion,
} from '../reviewHelper';
import type { EvaluatorSpec } from '../types/domain';

function evaluator(canonicalAnswer: string, extra: Partial<EvaluatorSpec> = {}): EvaluatorSpec {
  return {
    evaluatorId: 'synthetic-evaluator',
    evaluatorVersion: '1.0.0',
    evaluatorType: 'deterministic_numeric',
    canonicalAnswer,
    acceptedEquivalents: [],
    ...extra,
  };
}

function question(overrides: Partial<ReviewHelperQuestion> = {}): ReviewHelperQuestion {
  return {
    itemId: 'item-a',
    stem: 'What is 6 multiplied by 4?',
    canonicalAnswer: '24',
    acceptedEquivalents: [],
    options: [],
    correctOptionIds: [],
    hints: [
      { level: 0, text: 'Think about equal groups.' },
      { level: 1, text: 'You are adding six four times.' },
      { level: 2, text: 'Multiply the two numbers.' },
      { level: 3, text: '6 x 4 = ___' },
    ],
    evaluator: evaluator('24'),
    ...overrides,
  };
}

test('a clean question has no flags', () => {
  assert.deepEqual(flagQuestionForReview(question(), [question()]), []);
});

test('the same wording in different case and spacing is a duplicate', () => {
  const first = question({ itemId: 'item-a', stem: 'What is 6 multiplied by 4?' });
  const second = question({
    itemId: 'item-b',
    stem: '  what is 6   MULTIPLIED by 4 ',
    canonicalAnswer: '31',
    evaluator: evaluator('31'),
    hints: [],
  });
  const flags = flagQuestionForReview(first, [first, second]);
  assert.deepEqual(flags.map((flag) => flag.code), ['duplicate_stem']);
  assert.equal(flags[0]?.relatedItemId, 'item-b');
  assert.match(flags[0]?.reason ?? '', /item-b/);
});

test('a distinctive answer set shared by two questions is a duplicate', () => {
  const first = question({
    itemId: 'item-a',
    stem: 'Which fraction is three quarters?',
    canonicalAnswer: '3/4',
    evaluator: evaluator('3/4', { evaluatorType: 'deterministic_fraction' }),
  });
  const second = question({
    itemId: 'item-b',
    stem: 'Pick the fraction that means three out of four parts.',
    canonicalAnswer: '3/4',
    evaluator: evaluator('3/4', { evaluatorType: 'deterministic_fraction' }),
  });
  const flags = flagQuestionForReview(first, [first, second]);
  assert.deepEqual(flags.map((flag) => flag.code), ['duplicate_answer_set']);
  assert.equal(flags[0]?.relatedItemId, 'item-b');
});

test('a shared bare number is not treated as a duplicate', () => {
  const first = question({
    itemId: 'item-a',
    stem: 'How many apples are left?',
    canonicalAnswer: '6',
    evaluator: evaluator('6'),
    hints: [],
  });
  const second = question({
    itemId: 'item-b',
    stem: 'How many groups of two?',
    canonicalAnswer: '6',
    evaluator: evaluator('6'),
    hints: [],
  });
  assert.deepEqual(flagQuestionForReview(first, [first, second]), []);
});

test('a hint that shows the answer is flagged with its level', () => {
  const leaking = question({
    hints: [
      { level: 0, text: 'Think about equal groups.' },
      { level: 1, text: 'Multiply 6 x 4 = 24 to finish.' },
    ],
  });
  const flags = flagQuestionForReview(leaking, [leaking]);
  assert.deepEqual(flags.map((flag) => flag.code), ['hint_leak']);
  assert.match(flags[0]?.reason ?? '', /L1/);
});

test('a hint that repeats a number from the question is not a leak', () => {
  const safe = question({
    stem: 'Share 12 apples equally among 3 friends.',
    canonicalAnswer: '4',
    evaluator: evaluator('4'),
    hints: [{ level: 0, text: 'Look at the 12 apples and the 3 friends.' }],
  });
  assert.deepEqual(flagQuestionForReview(safe, [safe]), []);
});

test('a stored answer the evaluator rejects is flagged as a mismatch', () => {
  const mismatched = question({ canonicalAnswer: '26', evaluator: evaluator('24') });
  const flags = flagQuestionForReview(mismatched, [mismatched]);
  assert.deepEqual(flags.map((flag) => flag.code), ['answer_mismatch']);
  assert.match(flags[0]?.reason ?? '', /"26"/);
  assert.match(flags[0]?.reason ?? '', /"24"/);
});

test('a stored answer that differs from the marked option is flagged as a mismatch', () => {
  const choice = question({
    canonicalAnswer: '24',
    options: [{ id: 'option-a', label: '26' }, { id: 'option-b', label: '24' }],
    correctOptionIds: ['option-a'],
    evaluator: evaluator('24', { evaluatorType: 'exact_choice' }),
  });
  const flags = flagQuestionForReview(choice, [choice]);
  assert.deepEqual(flags.map((flag) => flag.code), ['answer_mismatch']);
  assert.match(flags[0]?.reason ?? '', /marked option "26"/);
});

test('flags come back worst first and the worst one is the one to show', () => {
  const leakingAndRepeated = question({
    canonicalAnswer: '26',
    evaluator: evaluator('24'),
    hints: [{ level: 2, text: 'Multiply 6 x 4 = 26 to finish.' }],
  });
  const other = question({
    itemId: 'item-b',
    stem: leakingAndRepeated.stem,
    canonicalAnswer: '26',
    evaluator: evaluator('24'),
  });
  const flags = flagQuestionForReview(leakingAndRepeated, [leakingAndRepeated, other]);
  assert.deepEqual(
    flags.map((flag) => flag.code),
    ['answer_mismatch', 'hint_leak', 'duplicate_stem'],
  );
  const severities = flags.map((flag) => REVIEW_FLAG_SEVERITY[flag.code]);
  assert.deepEqual(severities, [...severities].sort((left, right) => left - right));
});

test('flags are keyed by item for a whole topic', () => {
  const leaking = question({ itemId: 'item-leak', hints: [{ level: 1, text: 'The answer is 24.' }] });
  const clean = question({ itemId: 'item-clean', stem: 'How many tens are in 40?' , canonicalAnswer: '4', evaluator: evaluator('4'), hints: [] });
  const flags = flagTopicQuestions([leaking, clean]);
  assert.deepEqual(flags.get('item-leak')?.map((flag) => flag.code), ['hint_leak']);
  assert.deepEqual(flags.get('item-clean'), []);
});

test('helper questions are read from the stored bank records', () => {
  const built = reviewHelperQuestionFromRecords(
    'item-record',
    {
      stem: 'What is 6 multiplied by 4?',
      optionsPublic: [{ id: 'option-a', label: '24' }],
      hintsSafe: { L0: 'Equal groups.', L1: 'Six fours.', L2: 'Multiply.', L3: '6 x 4 = __' },
    } as never,
    {
      canonicalAnswer: '24',
      acceptedEquivalents: ['24.0'],
      correctOptionIds: ['option-a'],
      evaluator: evaluator('24'),
    } as never,
  );
  assert.equal(built.itemId, 'item-record');
  assert.equal(built.stem, 'What is 6 multiplied by 4?');
  assert.equal(built.canonicalAnswer, '24');
  assert.deepEqual(built.hints.map((hint) => hint.level), [0, 1, 2, 3]);
  assert.equal(built.hints[2]?.text, 'Multiply.');
  assert.deepEqual(flagQuestionForReview(built, [built]), []);
});
