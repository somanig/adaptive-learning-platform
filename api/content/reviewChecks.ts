import type { ContentItem, ItemReview } from './ports';
import type {
  ConfidentialQuestionRecord,
  PublicQuestionRecord,
  QuestionValidationResult,
} from './types/questionBank';
import { evaluateDeterministicAnswer } from './lib/mathEvaluator';
import { isQuestionEligibleForStudentDelivery } from './lib/questionBankPolicy';

export const REVIEW_DIMENSIONS = ['curriculum', 'mathematics', 'hintSafety'] as const;
export type ReviewDimension = typeof REVIEW_DIMENSIONS[number];

export interface QuestionReviewCheck {
  code: string;
  label: string;
  passed: boolean;
  message: string;
}

export interface QuestionReviewSource {
  item: ContentItem;
  publicRecord: PublicQuestionRecord | null;
  confidentialRecord: ConfidentialQuestionRecord | null;
  validationRecord: QuestionValidationResult | null;
  reviews: readonly ItemReview[];
}

export interface QuestionReviewEvaluation {
  checks: QuestionReviewCheck[];
  contentHash: string;
  reviewPass: number;
  signoff: ItemReview | null;
  text: string;
  answer: string;
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right));
    return Object.fromEntries(entries.map(([key, nested]) => [key, stableValue(nested)]));
  }
  return value;
}

export function stableSerialize(value: unknown): string {
  return JSON.stringify(stableValue(value));
}

/** Hashes the complete reviewer-visible bank snapshot, not learner activity. */
export async function computeReviewContentHash(
  item: ContentItem,
  publicRecord: PublicQuestionRecord | null,
  confidentialRecord: ConfidentialQuestionRecord | null,
  validationRecord: QuestionValidationResult | null,
): Promise<string> {
  const snapshot = {
    item: {
      id: item.id,
      objectiveId: item.objectiveId,
      source: item.source,
      difficulty: item.difficulty,
      stem: item.stem,
      format: item.format,
      version: item.version,
    },
    publicRecord,
    confidentialRecord: confidentialRecord
      ? {
          canonicalAnswer: confidentialRecord.canonicalAnswer,
          acceptedEquivalents: confidentialRecord.acceptedEquivalents,
          evaluator: confidentialRecord.evaluator,
          hintLadder: confidentialRecord.hintLadder,
          workedSolution: confidentialRecord.workedSolution,
          keyTakeaway: confidentialRecord.keyTakeaway,
          explanation: confidentialRecord.explanation,
        }
      : null,
    validationRecord,
  };
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(stableSerialize(snapshot)),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function check(
  code: string,
  label: string,
  passed: boolean,
  passedMessage: string,
  failedMessage: string,
): QuestionReviewCheck {
  return {
    code,
    label,
    passed,
    message: passed ? passedMessage : failedMessage,
  };
}

/** Ports the prototype's validity, publication, quarantine, human-review and answer checks. */
export function evaluateQuestionReviewChecks(
  source: Omit<QuestionReviewSource, 'reviews'>,
): QuestionReviewCheck[] {
  const { item, publicRecord, confidentialRecord, validationRecord } = source;
  const checks: QuestionReviewCheck[] = [];

  const valid = Boolean(
    item.source === 'bank'
    && item.version >= 1
    && item.stem.trim()
    && validationRecord?.isValid === true
    && validationRecord.evaluatorSmokePassed === true,
  );
  checks.push(check(
    'question_valid',
    'Stored validation marks the question valid',
    valid,
    'Stored validation marks the question valid.',
    'Stored validation is missing or marks the question invalid.',
  ));

  const published = publicRecord?.publicationStatus === 'published';
  checks.push(check(
    'publication_status',
    'Publication status is published',
    published,
    'Publication status is published.',
    'Publication status must be published.',
  ));

  const quarantineClear = Boolean(
    publicRecord
    && publicRecord.quarantineStatus === 'none'
    && isQuestionEligibleForStudentDelivery(publicRecord),
  );
  checks.push(check(
    'quarantine_clear',
    'Question is not quarantined',
    quarantineClear,
    'Question is not quarantined.',
    'Quarantine status must be none.',
  ));

  const humanReviewClear = publicRecord?.requiresHumanReview !== true;
  checks.push(check(
    'human_review_clear',
    'Question does not require additional human review',
    Boolean(publicRecord) && humanReviewClear,
    'No extra human-review flag is set.',
    'Question is missing or flagged for additional human review.',
  ));

  let answerPassed = false;
  let answerMessage = 'The evaluator specification is missing or invalid.';
  const canonicalAnswer = confidentialRecord?.canonicalAnswer.trim() ?? '';
  if (!canonicalAnswer) {
    answerMessage = 'The evaluator has no canonical answer.';
  } else if (!confidentialRecord?.evaluator) {
    answerMessage = 'The evaluator specification is missing or invalid.';
  } else {
    try {
      const outcome = evaluateDeterministicAnswer(
        canonicalAnswer,
        confidentialRecord.evaluator,
        false,
      );
      answerPassed = outcome.outcome === 'correct' && outcome.score === 1;
      answerMessage = answerPassed
        ? 'Canonical answer passes the deterministic evaluator self-check.'
        : `Evaluator self-check failed with outcome ${outcome.outcome}.`;
    } catch {
      answerMessage = 'Evaluator self-check could not be completed.';
    }
  }
  checks.push({
    code: 'valid_answer',
    label: 'Answer is valid',
    passed: answerPassed,
    message: answerMessage,
  });

  return checks;
}

function currentReviewPass(reviews: readonly ItemReview[], contentHash: string): number {
  const matching = reviews.find((review) => review.contentHash === contentHash);
  if (matching) return matching.reviewPass;
  return reviews.reduce((highest, review) => Math.max(highest, review.reviewPass), 0) + 1;
}

function currentSignoff(
  reviews: readonly ItemReview[],
  contentHash: string,
  reviewPass: number,
): ItemReview | null {
  return reviews.find((review) =>
    review.reviewPass === reviewPass && review.contentHash === contentHash,
  ) ?? null;
}

export async function evaluateQuestionReviewSource(
  source: QuestionReviewSource,
): Promise<QuestionReviewEvaluation> {
  const contentHash = await computeReviewContentHash(
    source.item,
    source.publicRecord,
    source.confidentialRecord,
    source.validationRecord,
  );
  const reviewPass = currentReviewPass(source.reviews, contentHash);
  const signoff = currentSignoff(source.reviews, contentHash, reviewPass);
  return {
    checks: evaluateQuestionReviewChecks(source),
    contentHash,
    reviewPass,
    signoff,
    text: source.publicRecord?.stem.trim() || source.item.stem,
    answer: source.confidentialRecord?.canonicalAnswer.trim() ?? '',
  };
}
