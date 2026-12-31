export type DraftInteractionType = 'single_choice' | 'numeric_input' | 'fraction_input';
export type DraftEvaluatorType = 'exact_choice' | 'deterministic_numeric' | 'deterministic_fraction';

export interface DraftValidationContext {
  purpose: string;
  difficultyLevel: number;
  slpDimensions: readonly string[];
  misconceptionCodes: readonly string[];
}

export interface ValidatedQuestionDraft {
  purpose: string;
  difficultyLevel: number;
  interactionType: DraftInteractionType;
  prompt: string;
  contextLabel: string;
  options: Array<{ label: string; isCorrect: boolean; misconceptionCode?: string }>;
  hints: [string, string, string];
  hintLadder: { L0: string; L1: string; L2: string; L3: string };
  evaluatorDraft: {
    evaluatorType: DraftEvaluatorType;
    canonicalAnswer: string;
    acceptedEquivalents?: string[];
    unit?: string;
    tolerance?: number;
    requireSimplified?: boolean;
  };
  difficulty: Record<string, number>;
  slpDimensions: string[];
  solutionSummary: string;
  keyTakeaway: string;
  misconceptionCodes: string[];
}

export class DraftContractError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'DraftContractError';
  }
}

const DIFFICULTY_KEYS = [
  'numberComplexity',
  'steps',
  'abstraction',
  'representation',
  'contextFamiliarity',
  'reasoningDemand',
  'languageLoad',
  'scaffolding',
  'transferDemand',
] as const;

const INTERACTIONS = new Set<DraftInteractionType>([
  'single_choice',
  'numeric_input',
  'fraction_input',
]);

const EVALUATORS = new Set<DraftEvaluatorType>([
  'exact_choice',
  'deterministic_numeric',
  'deterministic_fraction',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonBlank(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) throw new DraftContractError(`${label} must be an object.`);
  return value;
}

function requireNonBlank(value: unknown, label: string): string {
  if (!nonBlank(value)) throw new DraftContractError(`${label} must be a nonblank string.`);
  return value;
}

function requireStringArray(value: unknown, label: string, allowed?: ReadonlySet<string>): string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
    throw new DraftContractError(`${label} must be an array of strings.`);
  }
  if (allowed && value.some((item) => !allowed.has(item))) {
    throw new DraftContractError(`${label} contains a value outside the objective.`);
  }
  return value as string[];
}

function validateDifficulty(value: unknown): Record<string, number> {
  const difficulty = requireRecord(value, 'difficulty');
  for (const key of DIFFICULTY_KEYS) {
    const dimension = difficulty[key];
    if (!Number.isInteger(dimension) || Number(dimension) < 1 || Number(dimension) > 4) {
      throw new DraftContractError(`difficulty.${key} must be an integer from 1 to 4.`);
    }
  }
  return Object.fromEntries(DIFFICULTY_KEYS.map((key) => [key, Number(difficulty[key])]));
}

function validateHints(value: unknown): [string, string, string] {
  if (!Array.isArray(value) || value.length !== 3 || !value.every(nonBlank)) {
    throw new DraftContractError('hints must contain exactly three nonblank strings.');
  }
  return [value[0], value[1], value[2]];
}

function validateHintLadder(value: unknown): ValidatedQuestionDraft['hintLadder'] {
  const ladder = requireRecord(value, 'hintLadder');
  for (const key of ['L0', 'L1', 'L2', 'L3']) {
    requireNonBlank(ladder[key], `hintLadder.${key}`);
  }
  return {
    L0: String(ladder.L0),
    L1: String(ladder.L1),
    L2: String(ladder.L2),
    L3: String(ladder.L3),
  };
}

function validateEvaluator(value: unknown): ValidatedQuestionDraft['evaluatorDraft'] {
  const evaluator = requireRecord(value, 'evaluatorDraft');
  if (!EVALUATORS.has(String(evaluator.evaluatorType) as DraftEvaluatorType)) {
    throw new DraftContractError('evaluatorDraft.evaluatorType is not supported.');
  }
  const canonicalAnswer = requireNonBlank(evaluator.canonicalAnswer, 'evaluatorDraft.canonicalAnswer');
  if (evaluator.tolerance !== undefined && (typeof evaluator.tolerance !== 'number' || evaluator.tolerance < 0)) {
    throw new DraftContractError('evaluatorDraft.tolerance must be a non-negative number.');
  }
  if (evaluator.requireSimplified !== undefined && typeof evaluator.requireSimplified !== 'boolean') {
    throw new DraftContractError('evaluatorDraft.requireSimplified must be boolean.');
  }
  return {
    evaluatorType: evaluator.evaluatorType as DraftEvaluatorType,
    canonicalAnswer,
    ...(Array.isArray(evaluator.acceptedEquivalents)
      ? { acceptedEquivalents: evaluator.acceptedEquivalents.filter(nonBlank) }
      : {}),
    ...(nonBlank(evaluator.unit) ? { unit: evaluator.unit } : {}),
    ...(typeof evaluator.tolerance === 'number' ? { tolerance: evaluator.tolerance } : {}),
    ...(typeof evaluator.requireSimplified === 'boolean' ? { requireSimplified: evaluator.requireSimplified } : {}),
  };
}

function validateOptions(
  value: unknown,
  interactionType: DraftInteractionType,
  allowedMisconceptions: ReadonlySet<string>,
): ValidatedQuestionDraft['options'] {
  const options = Array.isArray(value) ? value : [];
  if (interactionType === 'single_choice') {
    if (options.length < 2 || options.filter((option) => isRecord(option) && option.isCorrect === true).length !== 1) {
      throw new DraftContractError('single_choice requires at least two options and exactly one correct option.');
    }
  } else if (options.length !== 0) {
    throw new DraftContractError('Numeric and fraction interactions must not include choice options.');
  }
  return options.map((option) => {
    const record = requireRecord(option, 'option');
    const label = requireNonBlank(record.label, 'option.label');
    if (typeof record.isCorrect !== 'boolean') throw new DraftContractError('option.isCorrect must be boolean.');
    if (record.misconceptionCode !== undefined && !allowedMisconceptions.has(String(record.misconceptionCode))) {
      throw new DraftContractError('option.misconceptionCode is not defined by the objective.');
    }
    return {
      label,
      isCorrect: record.isCorrect,
      ...(record.misconceptionCode ? { misconceptionCode: String(record.misconceptionCode) } : {}),
    };
  });
}

export function validateQuestionDraft(
  value: unknown,
  context: DraftValidationContext,
): ValidatedQuestionDraft {
  const item = requireRecord(value, 'draft');
  if (item.purpose !== context.purpose) throw new DraftContractError('Draft purpose does not match the request.');
  if (item.difficultyLevel !== context.difficultyLevel) {
    throw new DraftContractError('Draft difficulty level does not match the blueprint.');
  }
  const interactionType = String(item.interactionType) as DraftInteractionType;
  if (!INTERACTIONS.has(interactionType)) throw new DraftContractError('interactionType is not supported.');
  const prompt = requireNonBlank(item.prompt, 'prompt');
  const contextLabel = requireNonBlank(item.contextLabel, 'contextLabel');
  const evaluatorDraft = validateEvaluator(item.evaluatorDraft);
  const difficulty = validateDifficulty(item.difficulty);
  const slpDimensions = requireStringArray(item.slpDimensions, 'slpDimensions', new Set(context.slpDimensions));
  if (slpDimensions.length === 0) throw new DraftContractError('slpDimensions must not be empty.');
  const misconceptionCodes = requireStringArray(
    item.misconceptionCodes,
    'misconceptionCodes',
    new Set(context.misconceptionCodes),
  );
  const solutionSummary = requireNonBlank(item.solutionSummary, 'solutionSummary');
  const keyTakeaway = requireNonBlank(item.keyTakeaway, 'keyTakeaway');
  return {
    purpose: context.purpose,
    difficultyLevel: context.difficultyLevel,
    interactionType,
    prompt,
    contextLabel,
    options: validateOptions(item.options, interactionType, new Set(context.misconceptionCodes)),
    hints: validateHints(item.hints),
    hintLadder: validateHintLadder(item.hintLadder),
    evaluatorDraft,
    difficulty,
    slpDimensions,
    solutionSummary,
    keyTakeaway,
    misconceptionCodes,
  };
}
