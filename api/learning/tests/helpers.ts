import type { DifficultyVector } from '../../content/types/domain';
import type { DifficultyBand, StudentDeliveredQuestion } from '../../content/types/questionBank';
import type { AttemptEvidence } from '../ports';
export function makeDifficulty(value: 1 | 2 | 3 | 4 = 1): DifficultyVector {
  return {
    numberComplexity: value, steps: value, abstraction: value, representation: value,
    contextFamiliarity: value, reasoningDemand: value, languageLoad: value,
    scaffolding: value, transferDemand: value,
  };
}
export function makeQuestion(
  overrides: Partial<StudentDeliveredQuestion> & {
    questionId: string;
    objectiveId: string;
    purpose: StudentDeliveredQuestion['purpose'];
  },
): StudentDeliveredQuestion {
  const band: DifficultyBand = overrides.difficultyBand ?? 'foundational';
  const level = overrides.level ?? 'P1';
  const pathway = overrides.pathway ?? 'Core';
  const cohort = overrides.cohort ??
    (level === 'P5'
      ? pathway === 'Foundation' ? 'P5_Foundation' : 'P5_Standard'
      : level === 'P6'
        ? pathway === 'Foundation' ? 'P6_Foundation' : 'P6_Standard'
        : level);
  const base: StudentDeliveredQuestion = {
    questionId: overrides.questionId,
    legacyItemId: overrides.legacyItemId ?? overrides.questionId,
    taskVersionId: overrides.taskVersionId ?? `tv_${overrides.questionId}`,
    variantFamilyId: overrides.variantFamilyId ?? `vf_${overrides.questionId}`,
    questionVersion: '1.0',
    objectiveId: overrides.objectiveId,
    objectiveCode: overrides.objectiveCode ?? 'P1-TEST-01',
    objectiveTitle: overrides.objectiveTitle ?? 'Synthetic objective',
    officialTopicId: null, microTopicId: null, cohort,
    subject: 'Mathematics', level, pathway,
    strand: overrides.strand ?? 'Whole Numbers',
    topic: 'Synthetic topic', subtopic: 'Synthetic subtopic',
    stem: 'Synthetic stem for tests.', contextLabel: 'Synthetic context',
    format: overrides.format ?? 'numeric_input',
    optionsPublic: [], unitLabel: null, inputPlaceholder: null,
    hintsSafe: { L0: 'Nudge', L1: 'Cue', L2: 'Step', L3: 'Scaffold' },
    difficulty: makeDifficulty(), difficultyVersion: 'ws02-9axis-v1',
    difficultyBand: band,
    studentDifficultyBand: band === 'foundational' ? 'Basic' : band === 'standard' ? 'Medium' : 'Expert',
    difficultyMean: band === 'foundational' ? 1 : band === 'standard' ? 2 : 3,
    purpose: overrides.purpose,
    instructionalApproaches: [],
    slpDimensions: ['conceptual_understanding'],
    isTransferVariant: overrides.purpose === 'transfer',
    isRetentionVariant: overrides.purpose === 'retention_check',
    source: 'static_fallback',
    deliveredAt: '2026-01-01T00:00:00.000Z',
  };
  return { ...base, ...overrides };
}
export function makeAttempt(
  overrides: Partial<AttemptEvidence> & { attemptId: string },
): AttemptEvidence {
  return {
    attemptId: overrides.attemptId,
    learnerId: overrides.learnerId ?? 'learner_a',
    objectiveId: overrides.objectiveId ?? 'p1_number_bonds_10',
    sessionKind: overrides.sessionKind ?? 'practice',
    itemSource: overrides.itemSource ?? 'bank',
    itemReleased: overrides.itemReleased ?? false,
    correct: overrides.correct ?? true,
    skipped: overrides.skipped,
    isInvalidFormat: overrides.isInvalidFormat,
    isUnavailable: overrides.isUnavailable,
    hintsUsed: overrides.hintsUsed ?? 0,
    maxHintLevel: overrides.maxHintLevel,
    misconceptionCode: overrides.misconceptionCode,
    resolvesMisconceptionCodes: overrides.resolvesMisconceptionCodes,
    mode: overrides.mode,
    evidenceGroupId: overrides.evidenceGroupId,
    difficulty: overrides.difficulty,
    practiceMethod: overrides.practiceMethod,
    at: overrides.at ?? '2026-01-01T00:00:00.000Z',
  };
}
