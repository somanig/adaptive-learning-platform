import { checkHintForAnswerLeak } from './lib/hintAnswerLeak';
import { evaluateDeterministicAnswer } from './lib/mathEvaluator';
import type { EvaluatorSpec, HintLevel } from './types/domain';
import type {
  ConfidentialQuestionRecord,
  PublicQuestionRecord,
} from './types/questionBank';

/** The three problem kinds a reviewer should look at first. */
export const REVIEW_FLAG_CODES = [
  'answer_mismatch',
  'hint_leak',
  'duplicate_stem',
  'duplicate_answer_set',
] as const;
export type ReviewFlagCode = typeof REVIEW_FLAG_CODES[number];

/**
 * Lower is more likely to be a real problem. The queue uses it to put flagged
 * questions above clean ones, with the worst problem first.
 */
export const REVIEW_FLAG_SEVERITY: Readonly<Record<ReviewFlagCode, number>> = {
  answer_mismatch: 0,
  hint_leak: 1,
  duplicate_stem: 2,
  duplicate_answer_set: 2,
};

export interface ReviewFlag {
  code: ReviewFlagCode;
  /** Plain sentence for the reviewer, shown next to the question. */
  reason: string;
  /** The other question, when the flag is a duplicate. */
  relatedItemId?: string;
}

/** The reviewer-visible parts of one question. Nothing here is student data. */
export interface ReviewHelperQuestion {
  itemId: string;
  stem: string;
  canonicalAnswer: string;
  acceptedEquivalents: readonly string[];
  options: readonly { id: string; label: string }[];
  correctOptionIds: readonly string[];
  hints: readonly { level: HintLevel; text: string }[];
  evaluator: EvaluatorSpec | null;
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Wording comparison ignores case, spacing and trailing punctuation. */
function normalizeStem(value: string): string {
  return normalizeText(value).replace(/[\s.?!,;:]+$/, '');
}

function answerSet(question: ReviewHelperQuestion): string[] {
  const parts = [question.canonicalAnswer, ...question.acceptedEquivalents]
    .map(normalizeText)
    .filter(Boolean);
  return [...new Set(parts)].sort();
}

/**
 * A shared answer only means "duplicate" when the answer is distinctive. Bare
 * one and two digit numbers repeat across a topic by chance, so they are not
 * treated as a duplicate signal.
 */
function distinctiveAnswerSet(set: readonly string[]): string[] | null {
  if (set.length > 1) return [...set];
  const only = set[0];
  if (!only || /^-?\d{1,2}$/.test(only)) return null;
  return [only];
}

export function reviewHelperQuestionFromRecords(
  itemId: string,
  publicRecord: PublicQuestionRecord | null,
  confidentialRecord: ConfidentialQuestionRecord | null,
  fallbackStem = '',
): ReviewHelperQuestion {
  return {
    itemId,
    stem: publicRecord?.stem.trim() || fallbackStem,
    canonicalAnswer: confidentialRecord?.canonicalAnswer.trim() ?? '',
    acceptedEquivalents: confidentialRecord?.acceptedEquivalents ?? [],
    options: publicRecord?.optionsPublic ?? [],
    correctOptionIds: confidentialRecord?.correctOptionIds ?? [],
    hints: ([0, 1, 2, 3] as const).map((level) => ({
      level,
      text: publicRecord?.hintsSafe?.[`L${level}`] ?? '',
    })),
    evaluator: confidentialRecord?.evaluator ?? null,
  };
}

function answerMismatchFlags(question: ReviewHelperQuestion): ReviewFlag[] {
  const stored = question.canonicalAnswer.trim();
  if (!stored) return [];
  const flags: ReviewFlag[] = [];
  if (question.evaluator) {
    try {
      const outcome = evaluateDeterministicAnswer(stored, question.evaluator);
      if (outcome.outcome !== 'correct' || outcome.score !== 1) {
        flags.push({
          code: 'answer_mismatch',
          reason: `The stored answer "${stored}" fails its own evaluator, which expects "${outcome.expectedDisplay}".`,
        });
      }
    } catch {
      flags.push({
        code: 'answer_mismatch',
        reason: `The stored answer "${stored}" could not be checked against its evaluator.`,
      });
    }
  }
  if (question.evaluator?.evaluatorType === 'exact_choice' && question.correctOptionIds.length === 1) {
    const marked = question.options.find((option) => option.id === question.correctOptionIds[0]);
    if (marked && normalizeText(marked.label) !== normalizeText(stored)) {
      flags.push({
        code: 'answer_mismatch',
        reason: `The stored answer "${stored}" differs from the marked option "${marked.label}".`,
      });
    }
  }
  return flags;
}

function hintLeakFlags(question: ReviewHelperQuestion): ReviewFlag[] {
  for (const hint of question.hints) {
    if (!hint.text.trim()) continue;
    const result = checkHintForAnswerLeak(hint.text, question.canonicalAnswer, hint.level, question.stem);
    if (result.leaked) {
      return [{
        code: 'hint_leak',
        reason: `Hint L${hint.level} gives the answer away${result.matchedToken ? ` ("${result.matchedToken}")` : ''}.`,
      }];
    }
  }
  return [];
}

function duplicateFlags(
  question: ReviewHelperQuestion,
  siblings: readonly ReviewHelperQuestion[],
): ReviewFlag[] {
  const stem = normalizeStem(question.stem);
  const answer = distinctiveAnswerSet(answerSet(question));
  const flags: ReviewFlag[] = [];
  let stemFound = false;
  let answerFound = false;
  for (const sibling of siblings) {
    if (sibling.itemId === question.itemId) continue;
    if (!stemFound && stem && stem === normalizeStem(sibling.stem)) {
      flags.push({
        code: 'duplicate_stem',
        reason: `Same question wording as ${sibling.itemId}.`,
        relatedItemId: sibling.itemId,
      });
      stemFound = true;
    }
    if (!answerFound && answer) {
      const other = answerSet(sibling);
      if (other.length > 0 && answer.join('|') === other.join('|')) {
        flags.push({
          code: 'duplicate_answer_set',
          reason: `Same answer set as ${sibling.itemId}.`,
          relatedItemId: sibling.itemId,
        });
        answerFound = true;
      }
    }
    if (stemFound && answerFound) break;
  }
  return flags;
}

/**
 * Flags the likely problems in one question. Pass the other questions in the
 * same objective so duplicate wording and duplicate answers can be compared.
 * Flags are ordered worst first, so the first one is the one to show.
 */
export function flagQuestionForReview(
  question: ReviewHelperQuestion,
  siblings: readonly ReviewHelperQuestion[] = [],
): ReviewFlag[] {
  return [
    ...answerMismatchFlags(question),
    ...hintLeakFlags(question),
    ...duplicateFlags(question, siblings),
  ];
}

export function flagTopicQuestions(
  questions: readonly ReviewHelperQuestion[],
): Map<string, ReviewFlag[]> {
  const flags = new Map<string, ReviewFlag[]>();
  for (const question of questions) {
    flags.set(question.itemId, flagQuestionForReview(question, questions));
  }
  return flags;
}
