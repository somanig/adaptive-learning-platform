import test from 'node:test';
import assert from 'node:assert/strict';
import { createP1DuplicateVariant } from '../scripts/repair-p1-duplicate-stems';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';

type Fixture = Parameters<typeof createP1DuplicateVariant>[0];

function fixture(overrides: Partial<Fixture>): Fixture {
  return {
    questionId: 'repair_test_question',
    microTopicId: '',
    difficultyLevel: 5,
    purpose: 'guided_practice',
    format: 'numeric_input',
    prompt: '',
    answer: '',
    workedSolution: '',
    hintLadder: { L0: 'Look carefully.', L1: 'Choose an operation.', L2: 'Write a number sentence.', L3: 'Check your answer.' },
    evaluator: { canonicalAnswer: '' },
    options: [],
    difficulty: {},
    ...overrides,
  } as Fixture;
}

function verify(question: Fixture, expectedExpression: RegExp): void {
  const variant = createP1DuplicateVariant(question, new Set([normalizeStudentFacingPrompt(question.prompt)]));
  assert.notEqual(normalizeStudentFacingPrompt(variant.prompt), normalizeStudentFacingPrompt(question.prompt));
  assert.notEqual(variant.answer, question.answer);
  assert.match(variant.workedSolution, expectedExpression);
  assert.ok((variant.prompt.match(/\d+/g) ?? []).length > 0);
}

test('deterministic P1 duplicate repair generates checked arithmetic variants for every affected microtopic', () => {
  verify(fixture({
    microTopicId: 'sg-math-p1-add-concept', difficultyLevel: 6,
    prompt: 'A board game token starts on space 0 and moves 19 spaces forward. Which space does it reach?',
    answer: '19', workedSolution: 'Start at 0 and move forward 19 steps. You land on 19.',
    evaluator: { canonicalAnswer: '19' },
  }), /Start at \d+ and move forward \d+ steps\. You land on \d+\./);

  verify(fixture({
    microTopicId: 'sg-math-p1-add-within20', difficultyLevel: 5,
    prompt: 'A number card shows 1 add 1 by counting on. What is the sum?',
    answer: '2', workedSolution: 'Start with 1 and count on 1: 1 + 1 = 2.',
    evaluator: { canonicalAnswer: '2' },
  }), /Start with \d+ and count on \d+: \d+ \+ \d+ = \d+\./);

  verify(fixture({
    microTopicId: 'sg-math-p1-addsub-100', difficultyLevel: 3,
    prompt: 'A base ten model shows 10 as 1 tens and 0 ones add 6. What number does the model show?',
    answer: '16', workedSolution: '10 + 6 = 16.',
    evaluator: { canonicalAnswer: '16' },
  }), /Use the base-ten model: \d+ \+ \d+ = \d+\./);

  verify(fixture({
    microTopicId: 'sg-math-p1-div-share', difficultyLevel: 8,
    prompt: '10 counters are shared equally among 5 groups. How many counters are in each group?',
    answer: '2', workedSolution: 'Share the 10 objects into 5 equal groups. Each group receives 2.',
    evaluator: { canonicalAnswer: '2' },
  }), /Share \d+ objects equally among \d+ groups\. Each group receives \d+, because \d+ groups of \d+ make \d+\./);

  verify(fixture({
    microTopicId: 'sg-math-p1-mental-2digit', difficultyLevel: 2,
    prompt: 'After a break calculate 20 minus 10 mentally.',
    answer: '10', workedSolution: '10 is 1 tens. Subtract 1 tens from 2 tens.',
    evaluator: { canonicalAnswer: '10' },
  }), /Calculate mentally: \d+ − \d+ = \d+\./);

  verify(fixture({
    microTopicId: 'sg-math-p1-money', difficultyLevel: 4,
    prompt: 'A coin tray contains 10 20 50 5. Find the total amount in cents.',
    answer: '85', workedSolution: 'Add the coin values: 10 + 20 + 50 + 5 = 85 cents.',
    evaluator: { canonicalAnswer: '85' },
  }), /Add the coin values: (?:\d+ \+ )+\d+ = \d+ cents\./);

  verify(fixture({
    microTopicId: 'sg-math-p1-mult-groups', difficultyLevel: 3,
    prompt: 'A class prepares 5 identical packs. Each pack contains 3 toy cars. How many toy cars are needed?',
    answer: '15', workedSolution: 'Multiply the number of groups by the number in each group: 5 × 3 = 15.',
    evaluator: { canonicalAnswer: '15' },
  }), /Multiply the number of groups by the number in each group: \d+ × \d+ = \d+\./);

  verify(fixture({
    microTopicId: 'sg-math-p1-sub-concept', difficultyLevel: 2,
    prompt: 'A game marker is on space 5 and moves back 1 space. Which space does it reach?',
    answer: '4', workedSolution: 'Start at 5 and count back 1 step. You land on 4.',
    evaluator: { canonicalAnswer: '4' },
  }), /Start at \d+ and count back \d+ steps\. You land on \d+\./);

  verify(fixture({
    microTopicId: 'sg-math-p1-sub-within20', difficultyLevel: 5,
    prompt: 'A box has 5 tokens. After some are moved away, 0 remain. How many were moved?',
    answer: '5', workedSolution: 'The missing number is 5, because 5 − 5 = 0.',
    evaluator: { canonicalAnswer: '5' },
  }), /The missing number is \d+, because \d+ − \d+ = \d+\./);
});
