import type { LearningObjective, TaskPurpose, SlpDimension } from '../../src/types/domain';
import { createQuestionBlueprint } from './questionBlueprint';
import type { ServerAIProviderPort } from '../lib/geminiClient';

export interface GeneratedQuestionDraft {
  purpose: TaskPurpose;
  difficultyLevel: number;
  interactionType: 'single_choice' | 'numeric_input' | 'fraction_input';
  prompt: string;
  contextLabel: string;
  options: Array<{ label: string; isCorrect: boolean; misconceptionCode?: string }>;
  hints: [string, string, string];
  hintLadder: { L0: string; L1: string; L2: string; L3: string };
  evaluatorDraft: {
    evaluatorType: 'exact_choice' | 'deterministic_numeric' | 'deterministic_fraction';
    canonicalAnswer: string;
    acceptedEquivalents?: string[];
    unit?: string;
    tolerance?: number;
    requireSimplified?: boolean;
  };
  difficulty: Record<string, number>;
  slpDimensions: SlpDimension[];
  solutionSummary: string;
  keyTakeaway: string;
  misconceptionCodes: string[];
}

export interface QuestionDraftGenerationResult {
  status: 'generated';
  objectiveId: string;
  blueprintVersion: string;
  providerId: string;
  model: string;
  latencyMs: number;
  draft: GeneratedQuestionDraft;
  reviewRequired: true;
  publicationStatus: 'unpublished_draft';
}

export class QuestionDraftGenerationError extends Error {
  constructor(
    message: string,
    readonly code: 'AI_UNAVAILABLE' | 'AI_INVALID_OUTPUT' | 'AI_GENERATION_FAILED',
  ) {
    super(message);
    this.name = 'QuestionDraftGenerationError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonBlank(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Generate one unpersisted candidate. Output is never approved or published here. */
export async function generateQuestionDraft(params: {
  objective: LearningObjective;
  purpose: TaskPurpose;
  difficultyLevel?: number;
  provider: ServerAIProviderPort;
  correlationId: string;
}): Promise<QuestionDraftGenerationResult> {
  const blueprint = createQuestionBlueprint({
    objective: params.objective,
    purpose: params.purpose,
    difficultyLevel: params.difficultyLevel,
  });

  const response = await params.provider.generate({
    correlationId: params.correlationId,
    systemInstruction: [
      'You are a curriculum content drafting assistant for primary mathematics.',
      'Follow the supplied objective exactly. Return original content only.',
      'You are not an approver, curriculum authority, or publisher.',
      'Return one JSON object matching the supplied schema. No markdown.',
      'Never include learner personal data or claim official curriculum endorsement.',
    ].join(' '),
    input: blueprint.prompt,
    jsonSchema: blueprint.responseSchema,
    thinkingLevel: 'medium',
    timeoutMs: 45000,
  });

  if (response.status !== 'OK' || !response.parsedJson && !response.outputText) {
    throw new QuestionDraftGenerationError(
      'The AI provider did not return a usable draft. No content was saved.',
      response.status === 'TIMEOUT' || response.status === 'RATE_LIMITED' || response.status === 'PROVIDER_ERROR'
        ? 'AI_UNAVAILABLE'
        : 'AI_GENERATION_FAILED',
    );
  }

  let payload: unknown = response.parsedJson;
  if (!payload && response.outputText) {
    try {
      payload = JSON.parse(response.outputText);
    } catch {
      throw new QuestionDraftGenerationError('The AI response was not valid JSON.', 'AI_INVALID_OUTPUT');
    }
  }

  if (!isRecord(payload) || !Array.isArray(payload.items) || payload.items.length !== 1) {
    throw new QuestionDraftGenerationError('The AI response did not contain exactly one draft item.', 'AI_INVALID_OUTPUT');
  }

  const item = payload.items[0];
  if (!isRecord(item)) {
    throw new QuestionDraftGenerationError('The generated item has an invalid structure.', 'AI_INVALID_OUTPUT');
  }

  const interactions = new Set(['single_choice', 'numeric_input', 'fraction_input']);
  const evaluatorTypes = new Set(['exact_choice', 'deterministic_numeric', 'deterministic_fraction']);
  const validDimensions = new Set(params.objective.slpDimensions);
  const validMisconceptions = new Set(params.objective.commonMisconceptions.map((m) => m.code));
  const difficulty = item.difficulty;
  const hintLadder: Record<string, unknown> | null = isRecord(item.hintLadder)
    ? (item.hintLadder as Record<string, unknown>)
    : null;

  if (
    item.purpose !== params.purpose ||
    item.difficultyLevel !== blueprint.difficultyLevel ||
    !interactions.has(String(item.interactionType)) ||
    !nonBlank(item.prompt) ||
    !nonBlank(item.contextLabel) ||
    !Array.isArray(item.hints) || item.hints.length !== 3 || !item.hints.every(nonBlank) ||
    !hintLadder ||
    !['L0', 'L1', 'L2', 'L3'].every((key) => nonBlank(hintLadder[key])) ||
    !isRecord(item.evaluatorDraft) ||
    !evaluatorTypes.has(String(item.evaluatorDraft.evaluatorType)) ||
    !nonBlank(item.evaluatorDraft.canonicalAnswer) ||
    !isRecord(difficulty) ||
    !Array.isArray(item.slpDimensions) || item.slpDimensions.length === 0 ||
    !item.slpDimensions.every((value) => typeof value === 'string' && validDimensions.has(value as SlpDimension)) ||
    !nonBlank(item.solutionSummary) || !nonBlank(item.keyTakeaway) ||
    !Array.isArray(item.misconceptionCodes) ||
    !item.misconceptionCodes.every((value) => typeof value === 'string' && validMisconceptions.has(value))
  ) {
    throw new QuestionDraftGenerationError(
      'The generated draft did not meet the required content structure. It was discarded.',
      'AI_INVALID_OUTPUT',
    );
  }

  const difficultyKeys = [
    'numberComplexity', 'steps', 'abstraction', 'representation', 'contextFamiliarity',
    'reasoningDemand', 'languageLoad', 'scaffolding', 'transferDemand',
  ];
  if (!difficultyKeys.every((key) => Number.isInteger(difficulty[key]) && Number(difficulty[key]) >= 1 && Number(difficulty[key]) <= 4)) {
    throw new QuestionDraftGenerationError('The draft has an invalid difficulty vector.', 'AI_INVALID_OUTPUT');
  }

  const options = Array.isArray(item.options) ? item.options : [];
  if (
    (item.interactionType === 'single_choice' && (options.length < 2 || options.filter((o) => isRecord(o) && o.isCorrect === true).length !== 1)) ||
    (item.interactionType !== 'single_choice' && options.length !== 0) ||
    !options.every((option) =>
      isRecord(option) && nonBlank(option.label) && typeof option.isCorrect === 'boolean' &&
      (option.misconceptionCode === undefined || validMisconceptions.has(String(option.misconceptionCode))),
    )
  ) {
    throw new QuestionDraftGenerationError('The draft answer options are inconsistent with its interaction type.', 'AI_INVALID_OUTPUT');
  }

  const draft: GeneratedQuestionDraft = {
    purpose: params.purpose,
    difficultyLevel: blueprint.difficultyLevel,
    interactionType: item.interactionType as GeneratedQuestionDraft['interactionType'],
    prompt: item.prompt,
    contextLabel: item.contextLabel,
    options: options.map((option) => ({
      label: String((option as Record<string, unknown>).label),
      isCorrect: Boolean((option as Record<string, unknown>).isCorrect),
      ...((option as Record<string, unknown>).misconceptionCode
        ? { misconceptionCode: String((option as Record<string, unknown>).misconceptionCode) }
        : {}),
    })),
    hints: item.hints as [string, string, string],
    hintLadder: {
      L0: String(hintLadder.L0),
      L1: String(hintLadder.L1),
      L2: String(hintLadder.L2),
      L3: String(hintLadder.L3),
    },
    evaluatorDraft: {
      evaluatorType: item.evaluatorDraft.evaluatorType as GeneratedQuestionDraft['evaluatorDraft']['evaluatorType'],
      canonicalAnswer: String(item.evaluatorDraft.canonicalAnswer),
      ...(Array.isArray(item.evaluatorDraft.acceptedEquivalents)
        ? { acceptedEquivalents: item.evaluatorDraft.acceptedEquivalents.filter(nonBlank) }
        : {}),
      ...(nonBlank(item.evaluatorDraft.unit) ? { unit: item.evaluatorDraft.unit } : {}),
      ...(typeof item.evaluatorDraft.tolerance === 'number' ? { tolerance: item.evaluatorDraft.tolerance } : {}),
      ...(typeof item.evaluatorDraft.requireSimplified === 'boolean'
        ? { requireSimplified: item.evaluatorDraft.requireSimplified }
        : {}),
    },
    difficulty: Object.fromEntries(difficultyKeys.map((key) => [key, Number(difficulty[key])])),
    slpDimensions: item.slpDimensions as SlpDimension[],
    solutionSummary: item.solutionSummary,
    keyTakeaway: item.keyTakeaway,
    misconceptionCodes: item.misconceptionCodes as string[],
  };

  return {
    status: 'generated',
    objectiveId: params.objective.id,
    blueprintVersion: blueprint.blueprintVersion,
    providerId: response.providerId,
    model: response.model,
    latencyMs: response.latencyMs,
    draft,
    reviewRequired: true,
    publicationStatus: 'unpublished_draft',
  };
}
