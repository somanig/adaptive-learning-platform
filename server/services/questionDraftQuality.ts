import type { LearningObjective } from '../../src/types/domain';
import type { GeneratedQuestionDraft } from './questionDraftGenerator';
import { checkHintForAnswerLeak } from '../../src/lib/aiTutor';
import { evaluateDeterministicAnswer } from '../../src/lib/mathEvaluator';

export type DraftQualitySeverity = 'error' | 'warning';
export interface DraftQualityIssue {
  code: string;
  severity: DraftQualitySeverity;
  field: string;
  message: string;
}
export interface DraftQualityReport {
  objectiveId: string;
  isValid: boolean;
  requiresHumanReview: true;
  evaluatorSmokePassed: boolean;
  errorCount: number;
  warningCount: number;
  issues: DraftQualityIssue[];
  checkedAt: string;
}

const AXES = [
  'numberComplexity', 'steps', 'abstraction', 'representation', 'contextFamiliarity',
  'reasoningDemand', 'languageLoad', 'scaffolding', 'transferDemand',
] as const;

function normalized(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Independent deterministic checks. This report is advisory and never approves or publishes content. */
export function validateGeneratedDraft(params: {
  objective: LearningObjective;
  draft: GeneratedQuestionDraft;
  checkedAt?: string;
}): DraftQualityReport {
  const { objective, draft } = params;
  const issues: DraftQualityIssue[] = [];
  const add = (code: string, severity: DraftQualitySeverity, field: string, message: string) =>
    issues.push({ code, severity, field, message });

  if (!Number.isInteger(draft.difficultyLevel) || draft.difficultyLevel < 1 || draft.difficultyLevel > 10) {
    add('INVALID_DIFFICULTY_LEVEL', 'error', 'difficultyLevel', 'Overall question difficulty must be an integer from 1 to 10.');
  }

  if (draft.purpose === 'independent_check') {
    for (const level of ['L0', 'L1', 'L2', 'L3'] as const) {
      const leak = checkHintForAnswerLeak(
        draft.hintLadder[level], draft.evaluatorDraft.canonicalAnswer, Number(level.slice(1)) as 0 | 1 | 2 | 3, draft.prompt,
      );
      if (leak.leaked) add('INDEPENDENT_HINT_LEAK', 'error', `hintLadder.${level}`, 'Independent-check support reveals or strongly signals the answer.');
    }
  } else {
    for (const level of ['L0', 'L1', 'L2', 'L3'] as const) {
      const leak = checkHintForAnswerLeak(
        draft.hintLadder[level], draft.evaluatorDraft.canonicalAnswer, Number(level.slice(1)) as 0 | 1 | 2 | 3, draft.prompt,
      );
      if (leak.leaked) add('HINT_ANSWER_LEAK', 'warning', `hintLadder.${level}`, 'Hint may reveal the canonical answer; reviewer attention is required.');
    }
  }

  const evaluator = {
    evaluatorId: 'draft_quality_smoke',
    evaluatorVersion: '1.0',
    evaluatorType: draft.evaluatorDraft.evaluatorType,
    canonicalAnswer: draft.evaluatorDraft.canonicalAnswer,
    acceptedEquivalents: draft.evaluatorDraft.acceptedEquivalents,
    unit: draft.evaluatorDraft.unit,
    tolerance: draft.evaluatorDraft.tolerance,
    requireSimplified: draft.evaluatorDraft.requireSimplified,
  } as const;
  const smoke = evaluateDeterministicAnswer(draft.evaluatorDraft.canonicalAnswer, evaluator as never, false);
  const evaluatorSmokePassed = smoke.outcome === 'correct' && smoke.score === 1;
  if (!evaluatorSmokePassed) add('EVALUATOR_SMOKE_FAILED', 'error', 'evaluatorDraft', 'The deterministic evaluator did not accept its own canonical answer.');

  const optionLabels = draft.options.map((option) => normalized(option.label));
  if (new Set(optionLabels).size !== optionLabels.length) {
    add('DUPLICATE_OPTION_LABEL', 'error', 'options', 'Answer options must be distinct.');
  }
  if (draft.interactionType === 'single_choice') {
    if (draft.options.length < 3) add('INSUFFICIENT_DISTRACTORS', 'warning', 'options', 'A primary-school single-choice item should normally provide at least three options.');
    if (draft.options.filter((option) => option.isCorrect).length !== 1) add('CORRECT_OPTION_COUNT', 'error', 'options', 'Exactly one answer option must be correct.');
  }

  const allowedDimensions = new Set(objective.slpDimensions);
  if (!draft.slpDimensions.every((dimension) => allowedDimensions.has(dimension))) {
    add('OBJECTIVE_DIMENSION_MISMATCH', 'error', 'slpDimensions', 'Question dimensions must be drawn from the selected objective.');
  }
  const allowedMisconceptions = new Set(objective.commonMisconceptions.map((item) => item.code));
  if (!draft.misconceptionCodes.every((code) => allowedMisconceptions.has(code))) {
    add('UNKNOWN_MISCONCEPTION_CODE', 'error', 'misconceptionCodes', 'Question uses a misconception code not defined for this objective.');
  }
  for (const axis of AXES) {
    const value = draft.difficulty[axis];
    if (!Number.isInteger(value) || value < 1 || value > 4) {
      add('INVALID_DIFFICULTY', 'error', `difficulty.${axis}`, 'Each difficulty dimension must be an integer from 1 to 4.');
    }
  }

  const existingPrompts = [...objective.guidedItems, ...objective.independentItems].map((item) => normalized(item.prompt));
  if (existingPrompts.includes(normalized(draft.prompt))) {
    add('EXACT_OBJECTIVE_DUPLICATE', 'error', 'prompt', 'The generated prompt duplicates an existing item for this objective.');
  }

  const errorCount = issues.filter((issue) => issue.severity === 'error').length;
  const warningCount = issues.filter((issue) => issue.severity === 'warning').length;
  return {
    objectiveId: objective.id,
    isValid: errorCount === 0,
    requiresHumanReview: true,
    evaluatorSmokePassed,
    errorCount,
    warningCount,
    issues,
    checkedAt: params.checkedAt ?? new Date().toISOString(),
  };
}
