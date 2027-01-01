// Reviewer helper for MEDHORA content rows.
//
// It reads one question row in the same shape as getReviewQueue (prompt/stem,
// answer, options, hints and the stored evaluator answer in private_json) and
// returns the reviewer-facing flags for that row. Duplicate detection needs the
// sibling questions in the same topic, so they may be passed as the second
// argument or through a sibling/questions/allQuestions field on the row.

export type ReviewFlagName = 'duplicate' | 'hint_leak' | 'answer_mismatch';

export interface ReviewFlag {
  flag: ReviewFlagName;
  code: ReviewFlagName;
  type: ReviewFlagName;
  reason: string;
  message: string;
}

interface ParsedQuestion {
  id: string;
  stem: string;
  answer: string;
  options: unknown[];
  hints: unknown;
  canonicalAnswer: string;
  computedAnswer: string;
}

function parseJson(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

function nonEmpty(value: unknown): string {
  return typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim();
}

function normalizeText(value: unknown): string {
  return nonEmpty(value).toLowerCase().replace(/\s+/g, ' ');
}

function readField(row: Record<string, unknown>, ...names: string[]): unknown {
  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(row, name) && row[name] !== undefined) {
      return row[name];
    }
  }
  return undefined;
}

function extractQuestion(input: unknown): ParsedQuestion {
  const direct = (input && typeof input === 'object' && !Array.isArray(input))
    ? input as Record<string, unknown>
    : {};
  const nested = (direct.question ?? direct.row ?? direct.item ?? direct.record) as unknown;
  const source = (nested && typeof nested === 'object' && !Array.isArray(nested))
    ? nested as Record<string, unknown>
    : direct;

  const publicData = parseJson(readField(source, 'public_json', 'publicJson', 'public')) ?? {};
  const privateData = parseJson(readField(source, 'private_json', 'privateJson', 'private')) ?? {};
  const reviewData = parseJson(readField(source, 'review_json', 'reviewJson', 'review')) ?? {};

  const evaluator = (privateData.evaluator && typeof privateData.evaluator === 'object' && !Array.isArray(privateData.evaluator))
    ? privateData.evaluator as Record<string, unknown>
    : null;

  const stem = nonEmpty(
    readField(source, 'stem', 'prompt', 'text', 'questionText')
    ?? reviewData.prompt
    ?? reviewData.stem
    ?? publicData.stem,
  );

  const answer = nonEmpty(
    readField(source, 'answer', 'reviewAnswer', 'expectedAnswer')
    ?? reviewData.answer,
  );

  const options = (() => {
    const directOptions = readField(source, 'options', 'answerOptions', 'optionSet');
    if (Array.isArray(directOptions)) return directOptions;
    if (Array.isArray(reviewData.options)) return reviewData.options;
    if (Array.isArray(publicData.options)) return publicData.options;
    if (Array.isArray(publicData.optionsPublic)) return publicData.optionsPublic;
    return [];
  })();

  const hints = readField(source, 'hints', 'hint', 'hintLadder', 'hintsSafe')
    ?? reviewData.hints
    ?? reviewData.hintLadder
    ?? publicData.hints
    ?? publicData.hintsSafe
    ?? {};

  const canonicalAnswer = nonEmpty(
    readField(source, 'canonicalAnswer', 'canonical_answer')
    ?? evaluator?.canonicalAnswer,
  );

  const computedAnswer = nonEmpty(
    readField(source, 'computedAnswer', 'computed_answer')
    ?? reviewData.answer
    ?? answer,
  );

  return {
    id: nonEmpty(readField(source, 'id', 'questionId', 'question_id')),
    stem,
    answer,
    options,
    hints,
    canonicalAnswer,
    computedAnswer,
  };
}

function flattenStrings(value: unknown, seen = new Set<unknown>()): string[] {
  if (value == null) return [];
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) {
    return value.flatMap((entry) => flattenStrings(entry, seen));
  }
  if (typeof value === 'object') {
    if (seen.has(value)) return [];
    seen.add(value);
    return Object.values(value as Record<string, unknown>)
      .flatMap((entry) => flattenStrings(entry, seen));
  }
  return [String(value)];
}

function normalizeAnswerSet(question: ParsedQuestion): string {
  const parts = [
    normalizeText(question.canonicalAnswer),
    normalizeText(question.answer),
    ...question.options.map((option) => normalizeText(option)),
  ].filter(Boolean);
  return [...new Set(parts)].sort().join('|');
}

function sameQuestion(_left: ParsedQuestion, _right: ParsedQuestion, leftRaw: unknown, rightRaw: unknown): boolean {
  const leftId = (leftRaw && typeof leftRaw === 'object')
    ? nonEmpty((leftRaw as Record<string, unknown>).id ?? (leftRaw as Record<string, unknown>).questionId ?? (leftRaw as Record<string, unknown>).question_id)
    : '';
  const rightId = (rightRaw && typeof rightRaw === 'object')
    ? nonEmpty((rightRaw as Record<string, unknown>).id ?? (rightRaw as Record<string, unknown>).questionId ?? (rightRaw as Record<string, unknown>).question_id)
    : '';
  if (leftId && rightId && leftId === rightId) return true;
  return leftRaw === rightRaw;
}

function collectSiblings(input: unknown, explicit: unknown): unknown[] {
  if (Array.isArray(explicit)) return explicit;
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    const record = input as Record<string, unknown>;
    for (const name of ['siblings', 'questions', 'allQuestions', 'topicQuestions', 'otherQuestions', 'rows']) {
      if (Array.isArray(record[name])) return record[name] as unknown[];
    }
  }
  return [];
}

function makeFlag(flag: ReviewFlagName, reason: string): ReviewFlag {
  return {
    flag,
    code: flag,
    type: flag,
    reason,
    message: reason,
  };
}

export function reviewQuestion(input: unknown, siblingsOrContext?: unknown): ReviewFlag[] {
  const siblings = collectSiblings(input, siblingsOrContext);
  const current = extractQuestion(input);
  const flags: ReviewFlag[] = [];

  for (const sibling of siblings) {
    if (sameQuestion(current, extractQuestion(sibling), input, sibling)) continue;
    const other = extractQuestion(sibling);
    const sameStem = Boolean(current.stem) && normalizeText(current.stem) === normalizeText(other.stem);
    const sameAnswerSet = Boolean(normalizeAnswerSet(current)) && normalizeAnswerSet(current) === normalizeAnswerSet(other);
    if (sameStem || sameAnswerSet) {
      flags.push(makeFlag(
        'duplicate',
        sameStem
          ? `Same normalised stem as another question in this topic${other.id ? ` (${other.id})` : ''}.`
          : `Same answer set as another question in this topic${other.id ? ` (${other.id})` : ''}.`,
      ));
      break;
    }
  }

  const answerText = normalizeText(current.answer || current.canonicalAnswer);
  if (answerText) {
    for (const hint of flattenStrings(current.hints)) {
      if (normalizeText(hint).includes(answerText)) {
        flags.push(makeFlag('hint_leak', 'The answer text appears inside a hint.'));
        break;
      }
    }
  }

  const stored = normalizeText(current.canonicalAnswer);
  const computed = normalizeText(current.computedAnswer);
  if (stored && computed && stored !== computed) {
    flags.push(makeFlag('answer_mismatch', 'The stored canonical answer differs from the answer the evaluator computes.'));
  }

  return flags;
}

export const getQuestionFlags = reviewQuestion;
export const flagQuestion = reviewQuestion;
export const reviewHelper = reviewQuestion;

export function reviewQuestions(inputs: unknown[]): Array<{ question: unknown; flags: ReviewFlag[] }> {
  return inputs.map((input, index) => ({
    question: input,
    flags: reviewQuestion(input, inputs.filter((_, itemIndex) => itemIndex !== index)),
  }));
}

export default reviewQuestion;