import assert from 'node:assert/strict';
import test from 'node:test';
import { DraftContractError, validateQuestionDraft } from '../draftValidation';

const context = {
  purpose: 'practice',
  difficultyLevel: 5,
  slpDimensions: ['reasoning', 'representation'],
  misconceptionCodes: ['wrong-operation'],
};

function validDraft() {
  return {
    purpose: 'practice',
    difficultyLevel: 5,
    interactionType: 'single_choice',
    prompt: 'Which expression represents three groups of four?',
    contextLabel: 'Multiplication',
    options: [
      { label: '3 × 4', isCorrect: true },
      { label: '3 + 4', isCorrect: false, misconceptionCode: 'wrong-operation' },
    ],
    hints: ['Read the groups.', 'Think of equal groups.', 'Multiply the number of groups by the group size.'],
    hintLadder: {
      L0: 'What is repeated?',
      L1: 'Count the equal groups.',
      L2: 'Use multiplication.',
      L3: 'Multiply 3 by 4.',
    },
    evaluatorDraft: {
      evaluatorType: 'exact_choice',
      canonicalAnswer: '3 × 4',
      acceptedEquivalents: ['3*4'],
      unit: 'groups',
      tolerance: 0,
      requireSimplified: false,
    },
    difficulty: {
      numberComplexity: 2,
      steps: 2,
      abstraction: 2,
      representation: 2,
      contextFamiliarity: 1,
      reasoningDemand: 2,
      languageLoad: 1,
      scaffolding: 3,
      transferDemand: 2,
    },
    slpDimensions: ['reasoning'],
    solutionSummary: 'There are three equal groups of four.',
    keyTakeaway: 'Equal groups can be represented by multiplication.',
    misconceptionCodes: ['wrong-operation'],
  };
}

test('draft contract accepts a valid objective-bound draft and preserves review fields', () => {
  const draft = validateQuestionDraft(validDraft(), context);
  assert.equal(draft.purpose, 'practice');
  assert.equal(draft.difficultyLevel, 5);
  assert.equal(draft.options.filter((option) => option.isCorrect).length, 1);
  assert.deepEqual(draft.hints.length, 3);
  assert.deepEqual(Object.keys(draft.hintLadder), ['L0', 'L1', 'L2', 'L3']);
  assert.equal(draft.difficulty.transferDemand, 2);
});

test('draft contract rejects purpose and blueprint difficulty mismatches', () => {
  assert.throws(
    () => validateQuestionDraft({ ...validDraft(), purpose: 'assessment' }, context),
    DraftContractError,
  );
  assert.throws(
    () => validateQuestionDraft({ ...validDraft(), difficultyLevel: 6 }, context),
    DraftContractError,
  );
});

test('draft contract rejects unsupported interaction and evaluator types', () => {
  assert.throws(
    () => validateQuestionDraft({ ...validDraft(), interactionType: 'free_text' }, context),
    DraftContractError,
  );
  assert.throws(
    () => validateQuestionDraft({
      ...validDraft(),
      evaluatorDraft: { evaluatorType: 'ai_judge', canonicalAnswer: '4' },
    }, context),
    DraftContractError,
  );
});

test('draft contract requires three hints, four hint levels and a complete difficulty vector', () => {
  assert.throws(() => validateQuestionDraft({ ...validDraft(), hints: ['one'] }, context), DraftContractError);
  assert.throws(() => validateQuestionDraft({
    ...validDraft(),
    hintLadder: { L0: 'one', L1: 'two', L2: 'three' },
  }, context), DraftContractError);
  assert.throws(() => validateQuestionDraft({
    ...validDraft(),
    difficulty: { ...validDraft().difficulty, transferDemand: 5 },
  }, context), DraftContractError);
});

test('draft contract binds SLP dimensions and misconception codes to the objective', () => {
  assert.throws(() => validateQuestionDraft({
    ...validDraft(),
    slpDimensions: ['unmapped-dimension'],
  }, context), DraftContractError);
  assert.throws(() => validateQuestionDraft({
    ...validDraft(),
    misconceptionCodes: ['unmapped-misconception'],
  }, context), DraftContractError);
});

test('draft contract enforces exactly one correct choice and no options for numeric interaction', () => {
  assert.throws(() => validateQuestionDraft({
    ...validDraft(),
    options: [{ label: '3 × 4', isCorrect: true }, { label: '3 + 4', isCorrect: true }],
  }, context), DraftContractError);
  assert.throws(() => validateQuestionDraft({
    ...validDraft(),
    interactionType: 'numeric_input',
  }, context), DraftContractError);
});
