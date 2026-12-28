import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGeneratedDraft } from '../server/services/questionDraftQuality';
import type { LearningObjective } from '../src/types/domain';

const objective = {
  id: 'obj_demo',
  slpDimensions: ['conceptual_understanding'],
  commonMisconceptions: [{ code: 'fraction_add_numerator_only' }],
  guidedItems: [],
  independentItems: [],
} as unknown as LearningObjective;

const draft = {
  purpose: 'guided_practice',
  difficultyLevel: 5,
  interactionType: 'single_choice',
  prompt: 'A ribbon is divided into 4 equal parts. What fraction is shaded?',
  contextLabel: 'Fractions',
  options: [
    { label: '1/4', isCorrect: true },
    { label: '2/4', isCorrect: false },
    { label: '3/4', isCorrect: false },
  ],
  hints: ['Look at the equal parts.', 'Count the shaded parts.', 'Write shaded parts over total parts.'],
  hintLadder: {
    L0: 'Look at the equal parts.',
    L1: 'Count the shaded parts.',
    L2: 'Write shaded parts over total parts.',
    L3: 'Check the numerator and denominator.',
  },
  evaluatorDraft: { evaluatorType: 'deterministic_fraction', canonicalAnswer: '1/4' },
  difficulty: {
    numberComplexity: 1, steps: 1, abstraction: 1, representation: 2,
    contextFamiliarity: 2, reasoningDemand: 1, languageLoad: 1, scaffolding: 2, transferDemand: 1,
  },
  slpDimensions: ['conceptual_understanding'],
  solutionSummary: 'One of four equal parts is shaded.',
  keyTakeaway: 'A fraction names equal parts of a whole.',
  misconceptionCodes: ['fraction_add_numerator_only'],
};

test('valid draft passes deterministic checks but remains for human review', () => {
  const report = validateGeneratedDraft({ objective, draft: draft as never, checkedAt: '2026-12-28T00:00:00Z' });
  assert.equal(report.isValid, true);
  assert.equal(report.requiresHumanReview, true);
  assert.equal(report.evaluatorSmokePassed, true);
});

test('duplicate options are rejected', () => {
  const report = validateGeneratedDraft({
    objective,
    draft: { ...draft, options: [...draft.options, { label: '1/4', isCorrect: false }] } as never,
  });
  assert.ok(report.issues.some((issue) => issue.code === 'DUPLICATE_OPTION_LABEL'));
});

test('unsupported SLP dimensions are rejected', () => {
  const report = validateGeneratedDraft({ objective, draft: { ...draft, slpDimensions: ['knowledge_retention'] } as never });
  assert.ok(report.issues.some((issue) => issue.code === 'OBJECTIVE_DIMENSION_MISMATCH'));
});

test('unrecognised misconception codes are rejected', () => {
  const report = validateGeneratedDraft({ objective, draft: { ...draft, misconceptionCodes: ['invented_code'] } as never });
  assert.ok(report.issues.some((issue) => issue.code === 'UNKNOWN_MISCONCEPTION_CODE'));
});

test('exact duplicate prompt is rejected', () => {
  const duplicateObjective = {
    ...objective,
    guidedItems: [{ prompt: draft.prompt }],
  } as never;
  const report = validateGeneratedDraft({ objective: duplicateObjective, draft: draft as never });
  assert.ok(report.issues.some((issue) => issue.code === 'EXACT_OBJECTIVE_DUPLICATE'));
});

test('independent-check answer leakage is a blocking issue', () => {
  const report = validateGeneratedDraft({
    objective,
    draft: { ...draft, purpose: 'independent_check', hintLadder: { ...draft.hintLadder, L0: 'The answer is 1/4.' } } as never,
  });
  assert.ok(report.issues.some((issue) => issue.code === 'INDEPENDENT_HINT_LEAK'));
});

test('overall question difficulty outside 1–10 is rejected', () => {
  const report = validateGeneratedDraft({ objective, draft: { ...draft, difficultyLevel: 11 } as never });
  assert.ok(report.issues.some((issue) => issue.code === 'INVALID_DIFFICULTY_LEVEL'));
});
