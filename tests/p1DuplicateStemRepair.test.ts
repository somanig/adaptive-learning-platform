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
  }), /\d+ \+ \d+ = \d+\. Use tens and ones to check the result\./);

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
  }), /\d+ − \d+ = \d+\. Use tens and ones to check the result\./);

  verify(fixture({
    microTopicId: 'sg-math-p1-money', difficultyLevel: 4,
    prompt: 'A coin tray contains 10 20 50 5. Find the total amount in cents.',
    answer: '85', workedSolution: 'Add the coin values: 10 + 20 + 50 + 5 = 85 cents.',
    evaluator: { canonicalAnswer: '85' },
  }), /Add the coin values: (?:\d+¢? \+ )+\d+¢? = \d+ cents\./);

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


function choiceFixture(overrides: Partial<Fixture>): Fixture {
  return fixture({
    format: 'single_choice',
    answer: 'a',
    evaluator: { type: 'exact_choice', canonicalAnswer: 'a' },
    options: [
      { id: 'a', label: 'correct option' },
      { id: 'b', label: 'wrong option one' },
      { id: 'c', label: 'wrong option two' },
    ],
    ...overrides,
  });
}

function verifyChoice(question: Fixture, expectedExpression: RegExp): void {
  const variant = createP1DuplicateVariant(question, new Set([normalizeStudentFacingPrompt(question.prompt)]));
  assert.notEqual(normalizeStudentFacingPrompt(variant.prompt), normalizeStudentFacingPrompt(question.prompt));
  assert.equal(variant.answer, 'a');
  assert.equal(variant.options?.length, 3);
  assert.equal(new Set(variant.options?.map((option) => option.label)).size, 3);
  assert.match(variant.workedSolution, expectedExpression);
}

test('single-choice P1 duplicate repairs rebuild correct options for all affected topics', () => {
  verifyChoice(choiceFixture({
    microTopicId: 'sg-math-p1-add-concept',
    prompt: 'Use the picture: 2 objects are in one group and 1 in another. Which equation represents joining the groups?',
    workedSolution: 'The two groups contain 2 and 1. The matching addition sentence is 2 + 1 = 3.',
  }), /matching addition sentence is \d+ \+ \d+ = \d+\./);

  verifyChoice(choiceFixture({
    microTopicId: 'sg-math-p1-div-share',
    prompt: 'There are 2 equal groups with 2 in each group. Which multiplication sentence checks that there are 4 objects altogether?',
    workedSolution: '2 groups with 2 in each make 4: 2 × 2 = 4.',
  }), /groups with \d+ in each make \d+: \d+ × \d+ = \d+\./);

  verifyChoice(choiceFixture({
    microTopicId: 'sg-math-p1-mult-groups',
    prompt: 'The repeated addition is 3 + 3 + 3. Which multiplication sentence represents the same groups?',
    workedSolution: '3 + 3 + 3 has 3 equal addends of 3. This is written as 3 × 3 = 9.',
  }), /matching multiplication sentence is \d+ × \d+ = \d+\./);

  verifyChoice(choiceFixture({
    microTopicId: 'sg-math-p1-sub-concept',
    prompt: 'Compare the two groups: Group A has 4 items and Group B has 1 item. Which statement is true?',
    workedSolution: 'The larger group has 4 and the smaller has 1. The difference is 4 − 1 = 3.',
  }), /Group A has \d+ and Group B has \d+\./);

  verifyChoice(choiceFixture({
    microTopicId: 'sg-math-p1-money',
    prompt: 'Which coin combination at the classroom shop makes 50 cents?',
    workedSolution: 'The values in the correct set add to 50 cents: 5¢ + 5¢ + 20¢ + 20¢.',
  }), /values in the correct set add to \d+ cents:/);
});

test('generated variants respect explicit numeric ceilings in the source difficulty calibration note', () => {
  const question = fixture({
    microTopicId: 'sg-math-p1-add-concept',
    difficultyLevel: 1,
    difficultyCalibrationNote: 'P1 addition concept level 1: totals remain within 5.',
    prompt: 'There are 0 shells and 1 shell. How many are there altogether?',
    answer: '1',
    workedSolution: '0 + 1 = 1.',
    evaluator: { canonicalAnswer: '1' },
  });
  const variant = createP1DuplicateVariant(
    question,
    new Set([normalizeStudentFacingPrompt(question.prompt)]),
  );
  const checkedText = [variant.prompt, variant.workedSolution].join(' ');
  const values = checkedText.match(/\d+/g)?.map(Number) ?? [];
  assert.ok(values.length > 0);
  assert.ok(values.every((value) => value <= 5), 'all generated operands and results must respect the level ceiling');
});
test('repair fails closed when evaluator aliases or hints could become stale', () => {
  const withEquivalent = fixture({
    microTopicId: 'sg-math-p1-add-concept',
    prompt: 'There are 1 shell and 1 shell. How many are there altogether?',
    answer: '2',
    workedSolution: '1 + 1 = 2.',
    evaluator: { canonicalAnswer: '2', acceptedEquivalentAnswers: ['two'] },
  });
  assert.throws(
    () => createP1DuplicateVariant(withEquivalent, new Set()),
    /accepted-equivalent answers/,
  );

  const withOperandHint = fixture({
    microTopicId: 'sg-math-p1-add-concept',
    prompt: 'There are 1 shell and 1 shell. How many are there altogether?',
    answer: '2',
    workedSolution: '1 + 1 = 2.',
    evaluator: { canonicalAnswer: '2' },
    hintLadder: { L0: 'Look at 1 shell.', L1: 'Join the groups.', L2: 'Write an addition sentence.', L3: 'Check the total.' },
  });
  assert.throws(
    () => createP1DuplicateVariant(withOperandHint, new Set()),
    /operand-specific hints/,
  );
});
test('single-choice distractors also respect explicit difficulty ceilings', () => {
  const question = choiceFixture({
    microTopicId: 'sg-math-p1-add-concept',
    difficultyLevel: 1,
    difficultyCalibrationNote: 'P1 addition concept level 1: totals remain within 5.',
    prompt: 'Two groups contain 1 and 1 objects. Which equation shows the total?',
    workedSolution: '1 + 1 = 2.',
  });
  const variant = createP1DuplicateVariant(
    question,
    new Set([normalizeStudentFacingPrompt(question.prompt)]),
  );
  const checkedText = [
    variant.prompt,
    variant.answer,
    variant.workedSolution,
    ...(variant.options ?? []).map((option) => option.label),
  ].join(' ');
  const values = checkedText.match(/\d+/g)?.map(Number) ?? [];
  assert.ok(values.length > 0);
  assert.ok(values.every((value) => value <= 5), 'prompt, answer, solution and distractors must respect the level ceiling');
});


test('make-ten duplicates may retain the invariant answer when the learner-facing prompt changes', () => {
  const question = fixture({
    microTopicId: 'sg-math-p1-add-within20',
    difficultyLevel: 3,
    prompt: 'Use a bond to make 10 first: what is 5 + 5?',
    answer: '10',
    workedSolution: '5 needs 5 to make 10. Split 5 into 5 and 0. Then 10 + 0 = 10.',
    evaluator: { canonicalAnswer: '10' },
  });
  const variant = createP1DuplicateVariant(
    question,
    new Set([normalizeStudentFacingPrompt(question.prompt)]),
  );
  assert.notEqual(normalizeStudentFacingPrompt(variant.prompt), normalizeStudentFacingPrompt(question.prompt));
  assert.equal(variant.answer, '10');
  assert.match(variant.workedSolution, /\d+ \+ \d+ = 10\./);
});
