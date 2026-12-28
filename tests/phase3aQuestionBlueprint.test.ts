import assert from 'node:assert/strict';
import test from 'node:test';
import type { LearningObjective } from '../src/types/domain';
import {
  createQuestionBlueprint,
  QuestionBlueprintError,
} from '../server/services/questionBlueprint';

function makeObjective(overrides: Record<string, unknown> = {}): LearningObjective {
  return {
    id: 'obj_p5_fraction_equivalence',
    code: 'P5-FRAC-001',
    version: '1.0.0',
    sourceId: 'curriculum-2025',
    sourceMappingNote: 'Mapped to the configured curriculum record.',
    officialTopicId: 'moe25_p5_fraction_1',
    title: 'Recognise equivalent fractions',
    level: 'P5',
    pathway: 'Standard',
    strand: 'Fractions & Decimals',
    topic: 'Fractions',
    subtopic: 'Equivalent fractions',
    knowledgeComponents: ['Equivalent fractions represent the same value.'],
    skills: ['Identify equivalent fractions.'],
    observableCompetency: 'Identify and explain equivalent fractions using a suitable representation.',
    slpDimensions: ['conceptual_understanding', 'representation_skills'],
    difficultyVector: {
      numberComplexity: 2,
      steps: 1,
      abstraction: 2,
      representation: 2,
      contextFamiliarity: 2,
      reasoningDemand: 2,
      languageLoad: 1,
      scaffolding: 2,
      transferDemand: 1,
    },
    estimatedMinutes: 5,
    prerequisites: [],
    summary: 'Understand that equivalent fractions name the same quantity.',
    conceptSteps: ['Compare equal-sized wholes.', 'Relate numerator and denominator.'],
    visual: { type: 'fraction_strips' },
    workedExample: { problem: '1/2 = 2/4', steps: [], finalAnswer: '2/4' },
    guidedItems: [],
    independentItems: [],
    parentHomeActivity: { title: 'Fractions at home', setting: 'Kitchen', steps: 'Compare equal portions.' },
    commonMisconceptions: [
      {
        code: 'fraction_add_numerator_only',
        title: 'Changes only the numerator',
        remediation: 'Use equal-sized fraction strips to compare both parts.',
      },
    ],
    initialReviewStatus: 'validated',
    ...overrides,
  } as unknown as LearningObjective;
}

test('creates a provider-neutral blueprint for a validated, mapped objective', () => {
  const objective = makeObjective();
  const blueprint = createQuestionBlueprint({ objective, purpose: 'guided_practice' });

  assert.equal(blueprint.objective.id, objective.id);
  assert.equal(blueprint.purpose, 'guided_practice');
  assert.equal(blueprint.difficultyLevel, 5);
  assert.match(blueprint.prompt, /TARGET QUESTION DIFFICULTY: 5\/10/);
  assert.equal(blueprint.requirements.itemCount, 1);
  assert.equal(blueprint.requirements.publicationStatus, 'unpublished_draft');
  assert.deepEqual(blueprint.requirements.hintLevels, ['L0', 'L1', 'L2', 'L3']);
  assert.match(blueprint.prompt, /Return exactly one item/);
  assert.match(blueprint.prompt, /Do not create an L4 hint/);
  assert.deepEqual(blueprint.objective.slpDimensions, objective.slpDimensions);
});

test('rejects objectives that have not reached validated lifecycle status', () => {
  assert.throws(
    () => createQuestionBlueprint({
      objective: makeObjective({ initialReviewStatus: 'in_review' }),
      purpose: 'diagnostic_broad',
    }),
    (error: unknown) =>
      error instanceof QuestionBlueprintError && error.code === 'OBJECTIVE_NOT_ELIGIBLE',
  );
});

test('rejects legacy or unmapped objectives', () => {
  for (const objective of [
    makeObjective({ officialTopicId: undefined }),
    makeObjective({ contentOrigin: 'legacy_demo_needs_remapping' }),
  ]) {
    assert.throws(
      () => createQuestionBlueprint({ objective, purpose: 'independent_check' }),
      (error: unknown) =>
        error instanceof QuestionBlueprintError && error.code === 'OBJECTIVE_NOT_CURRICULUM_MAPPED',
    );
  }
});

test('rejects incomplete objectives and invalid difficulty vectors', () => {
  assert.throws(
    () => createQuestionBlueprint({
      objective: makeObjective({ slpDimensions: [] }),
      purpose: 'teaching',
    }),
    (error: unknown) =>
      error instanceof QuestionBlueprintError && error.code === 'OBJECTIVE_INCOMPLETE',
  );

  assert.throws(
    () => createQuestionBlueprint({
      objective: makeObjective({
        difficultyVector: {
          numberComplexity: 5,
          steps: 1,
          abstraction: 2,
          representation: 2,
          contextFamiliarity: 2,
          reasoningDemand: 2,
          languageLoad: 1,
          scaffolding: 2,
          transferDemand: 1,
        },
      }),
      purpose: 'teaching',
    }),
    (error: unknown) =>
      error instanceof QuestionBlueprintError && error.code === 'OBJECTIVE_INCOMPLETE',
  );
});

test('independent-check blueprint explicitly prevents pre-submission answer support', () => {
  const blueprint = createQuestionBlueprint({
    objective: makeObjective(),
    purpose: 'independent_check',
  });

  assert.ok(blueprint.purposeInstructions.some((item) => item.includes('before the learner submits')));
  assert.ok(blueprint.safetyAndQualityConstraints.includes(
    'Do not use response speed, pauses, hints, retries, skipped items, or non-response as standalone negative evidence.',
  ));
});

test('transfer blueprint preserves the objective while requiring meaningful variation', () => {
  const blueprint = createQuestionBlueprint({
    objective: makeObjective(),
    purpose: 'transfer',
  });

  assert.equal(blueprint.objective.id, 'obj_p5_fraction_equivalence');
  assert.ok(blueprint.purposeInstructions.some((item) => item.includes('meaningfully different context')));
});
