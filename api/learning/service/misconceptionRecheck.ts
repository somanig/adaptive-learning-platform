import type { TaskPurpose } from '../../content/types/domain';
import type { LearningMode } from '../ports';

export interface QuestionBankEvaluationRequest {
  questionId: string;
  rawInput: string;
  isSkipped: boolean;
  misconceptionCodesToRecheck?: string[];
  allowUnpublished?: boolean;
}

export interface QuestionBankEvaluation {
  outcome: 'correct' | 'incorrect' | 'skipped' | 'invalid_format' | 'partial';
  misconceptionCode: string;
  /** Indexes into the caller's candidate codes that this item explicitly re-checks. */
  resolvedMisconceptionIndexes: number[];
}

/** The content question-bank lookups the learning wire needs. */
export interface QuestionBankFacts {
  getPublicQuestionById(
    questionId: string,
    allowUnpublished: boolean,
  ): Promise<{ item: { purpose: TaskPurpose } | null }>;
  evaluateQuestionSubmission(
    params: QuestionBankEvaluationRequest,
  ): Promise<QuestionBankEvaluation | null>;
}

export interface RecheckContext {
  correct: boolean;
  hintsUsed: number;
  mode: LearningMode;
  candidateCodes: readonly string[];
}

/**
 * Only a correct, unassisted independent, transfer or retention task may clear a
 * hypothesis. Guided or supported work never does.
 */
export function canResolveMisconception(context: RecheckContext): boolean {
  return (
    context.correct &&
    context.hintsUsed === 0 &&
    (context.mode === 'independent' ||
      context.mode === 'transfer' ||
      context.mode === 'retention') &&
    context.candidateCodes.length > 0
  );
}

/** Maps the evaluator's opaque indexes back to the learner's own hypothesis codes. */
export function resolvedCodesFromIndexes(
  candidateCodes: readonly string[],
  resolvedIndexes: readonly number[] | undefined,
): string[] {
  const codes = new Set<string>();
  for (const index of resolvedIndexes ?? []) {
    if (!Number.isInteger(index) || index < 0 || index >= candidateCodes.length) continue;
    const code = candidateCodes[index];
    if (typeof code === 'string' && code.length > 0) codes.add(code);
  }
  return [...codes];
}
