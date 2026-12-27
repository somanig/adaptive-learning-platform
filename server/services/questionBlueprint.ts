import type {
  DifficultyVector,
  LearningObjective,
  SlpDimension,
  TaskPurpose,
} from '../../src/types/domain';

export const QUESTION_BLUEPRINT_VERSION = '1.0.0' as const;

export class QuestionBlueprintError extends Error {
  readonly code:
    | 'OBJECTIVE_NOT_ELIGIBLE'
    | 'OBJECTIVE_NOT_CURRICULUM_MAPPED'
    | 'OBJECTIVE_INCOMPLETE'
    | 'INVALID_PURPOSE';

  constructor(
    code: QuestionBlueprintError['code'],
    message: string,
  ) {
    super(message);
    this.name = 'QuestionBlueprintError';
    this.code = code;
  }
}

export interface QuestionBlueprint {
  blueprintVersion: typeof QUESTION_BLUEPRINT_VERSION;
  promptVersion: 'question-generation-v1';
  objective: {
    id: string;
    code: string;
    version: string;
    title: string;
    level: LearningObjective['level'];
    pathway: LearningObjective['pathway'];
    strand: LearningObjective['strand'];
    topic: string;
    subtopic: string;
    officialTopicId: string;
    summary: string;
    observableCompetency: string;
    knowledgeComponents: string[];
    skills: string[];
    prerequisites: string[];
    slpDimensions: SlpDimension[];
    difficultyBaseline: DifficultyVector;
    commonMisconceptions: Array<{
      code: string;
      title: string;
      remediation: string;
    }>;
  };
  purpose: TaskPurpose;
  requirements: {
    itemCount: 1;
    supportedInteractionTypes: Array<'single_choice' | 'numeric_input' | 'fraction_input'>;
    originalContentOnly: true;
    humanReviewRequired: true;
    publicationStatus: 'unpublished_draft';
    answerEvaluation: 'deterministic_server_side_only';
    hintLevels: readonly ['L0', 'L1', 'L2', 'L3'];
  };
  purposeInstructions: string[];
  safetyAndQualityConstraints: string[];
  responseSchema: Record<string, unknown>;
  prompt: string;
}

const PURPOSE_INSTRUCTIONS: Record<TaskPurpose, string[]> = {
  diagnostic_broad: [
    'Sample the stated objective and its listed competency without implying a placement verdict.',
    'Keep the task age-appropriate and avoid unnecessary language or reading burden.',
    'Do not infer mastery, inability, or a stable misconception from this single task.',
  ],
  diagnostic_targeted: [
    'Target only the stated objective and the specific knowledge components relevant to it.',
    'Design the task so competing explanations can be distinguished where the objective context supports that distinction.',
    'Treat any misconception code as a hypothesis for later evidence, never as a fact about a learner.',
  ],
  teaching: [
    'Make the underlying concept visible and explain why the method works.',
    'Use a worked explanation or representation that is aligned to the objective.',
    'Do not present the task as an independent assessment.',
  ],
  guided_practice: [
    'Provide a clear opportunity to practise the stated competency with proportionate scaffolding.',
    'Make support progressively less directive across the hint sequence.',
    'Do not let hints reveal the final answer or substitute for the learner reasoning.',
  ],
  independent_check: [
    'Measure the stated competency without answer-revealing assistance before the learner submits a response.',
    'Do not show hints, worked steps, or the answer before the response is submitted.',
    'Any optional post-submission support must remain separate from the independent response evidence.',
  ],
  transfer: [
    'Use a meaningfully different context, representation, or structure while preserving the same underlying objective.',
    'Do not make the task harder merely by adding irrelevant reading or unfamiliar vocabulary.',
    'The task must evidence transfer of the stated learning, not an unrelated skill.',
  ],
  retention_check: [
    'Prompt retrieval or application of the stated learning without teaching the answer in advance.',
    'Keep the task proportionate and avoid treating one unsuccessful response as proof of forgetting.',
    'An interrupted or unattempted task must not be interpreted as negative learning evidence.',
  ],
};

const BASE_CONSTRAINTS = [
  'Generate original instructional content; do not reproduce or closely imitate copyrighted worksheets, textbooks, or proprietary question banks.',
  'Use only the supplied curriculum and objective context. Do not invent official MOE requirements, syllabus references, or endorsements.',
  'Preserve the objective, grade, and pathway. Do not silently move the task to another grade or pathway.',
  'Use only the supplied Student Learning Profile dimensions that the task can genuinely evidence. Do not tag all dimensions by default.',
  'Vary one major difficulty attribute at a time where practical. Keep the other attributes aligned to the supplied baseline.',
  'Do not use student self-rating, peer ranking, a global ability score, or a fixed numerical mastery threshold.',
  'Do not treat a single response as proof of mastery, inability, or a stable misconception.',
  'Do not use response speed, pauses, hints, retries, skipped items, or non-response as standalone negative evidence.',
  'Create age-appropriate wording and contexts. Do not request or include real learner personal information.',
  'Return a draft only. Do not publish, persist, or mark the generated content as approved.',
  'Treat every generated answer key, evaluator, hint, explanation, and misconception mapping as untrusted draft content requiring validation and human review.',
  'Keep answer keys and evaluator details server-side. Never include confidential evaluation data in student-facing output.',
  'Generate hint levels L0–L3 only. Do not generate an L4 hint or a parallel worked solution in the hint ladder.',
];

const DIFFICULTY_KEYS: Array<keyof DifficultyVector> = [
  'numberComplexity',
  'steps',
  'abstraction',
  'representation',
  'contextFamiliarity',
  'reasoningDemand',
  'languageLoad',
  'scaffolding',
  'transferDemand',
];

const RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['items'],
  properties: {
    items: {
      type: 'array',
      minItems: 1,
      maxItems: 1,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'purpose',
          'interactionType',
          'prompt',
          'contextLabel',
          'options',
          'hints',
          'hintLadder',
          'evaluatorDraft',
          'difficulty',
          'slpDimensions',
          'solutionSummary',
          'keyTakeaway',
          'misconceptionCodes',
        ],
        properties: {
          purpose: { type: 'string' },
          interactionType: {
            type: 'string',
            enum: ['single_choice', 'numeric_input', 'fraction_input'],
          },
          prompt: { type: 'string' },
          contextLabel: { type: 'string' },
          options: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['label', 'isCorrect'],
              properties: {
                label: { type: 'string' },
                isCorrect: { type: 'boolean' },
                misconceptionCode: { type: 'string' },
              },
            },
          },
          hints: {
            type: 'array',
            minItems: 3,
            maxItems: 3,
            items: { type: 'string' },
          },
          hintLadder: {
            type: 'object',
            additionalProperties: false,
            required: ['L0', 'L1', 'L2', 'L3'],
            properties: {
              L0: { type: 'string' },
              L1: { type: 'string' },
              L2: { type: 'string' },
              L3: { type: 'string' },
            },
          },
          evaluatorDraft: {
            type: 'object',
            additionalProperties: false,
            required: ['evaluatorType', 'canonicalAnswer'],
            properties: {
              evaluatorType: {
                type: 'string',
                enum: ['exact_choice', 'deterministic_numeric', 'deterministic_fraction'],
              },
              canonicalAnswer: { type: 'string' },
              acceptedEquivalents: { type: 'array', items: { type: 'string' } },
              unit: { type: 'string' },
              tolerance: { type: 'number', minimum: 0 },
              requireSimplified: { type: 'boolean' },
            },
          },
          difficulty: {
            type: 'object',
            additionalProperties: false,
            required: DIFFICULTY_KEYS,
            properties: Object.fromEntries(
              DIFFICULTY_KEYS.map((key) => [key, { type: 'integer', minimum: 1, maximum: 4 }]),
            ),
          },
          slpDimensions: {
            type: 'array',
            minItems: 1,
            uniqueItems: true,
            items: { type: 'string' },
          },
          solutionSummary: { type: 'string' },
          keyTakeaway: { type: 'string' },
          misconceptionCodes: {
            type: 'array',
            uniqueItems: true,
            items: { type: 'string' },
          },
        },
      },
    },
  },
};

function assertNonBlank(value: string, field: string): void {
  if (!value.trim()) {
    throw new QuestionBlueprintError('OBJECTIVE_INCOMPLETE', `Objective field "${field}" must not be blank.`);
  }
}

function assertDifficultyVector(vector: DifficultyVector): void {
  for (const key of DIFFICULTY_KEYS) {
    const value = vector[key];
    if (!Number.isInteger(value) || value < 1 || value > 4) {
      throw new QuestionBlueprintError(
        'OBJECTIVE_INCOMPLETE',
        `Objective difficulty attribute "${key}" must be an integer from 1 to 4.`,
      );
    }
  }
}

/**
 * Builds a deterministic, provider-neutral generation brief from an eligible,
 * curriculum-mapped objective. This function has no network, persistence, or
 * publication side effects.
 *
 * Eligibility is intentionally limited to objectives already validated for
 * content use. Candidate/draft/review and legacy-unmapped objectives are not
 * valid generation inputs.
 */
export function createQuestionBlueprint(params: {
  objective: LearningObjective;
  purpose: TaskPurpose;
}): QuestionBlueprint {
  const { objective, purpose } = params;

  if (!Object.prototype.hasOwnProperty.call(PURPOSE_INSTRUCTIONS, purpose)) {
    throw new QuestionBlueprintError('INVALID_PURPOSE', 'Unsupported question purpose.');
  }

  if (
    objective.initialReviewStatus !== 'validated' &&
    objective.initialReviewStatus !== 'approved_published'
  ) {
    throw new QuestionBlueprintError(
      'OBJECTIVE_NOT_ELIGIBLE',
      'Question drafting requires an objective with validated or approved_published lifecycle status.',
    );
  }

  if (
    objective.contentOrigin === 'legacy_demo_needs_remapping' ||
    !objective.officialTopicId?.trim()
  ) {
    throw new QuestionBlueprintError(
      'OBJECTIVE_NOT_CURRICULUM_MAPPED',
      'Question drafting requires a curriculum-mapped objective. Legacy or unmapped objectives must remain excluded.',
    );
  }

  assertNonBlank(objective.id, 'id');
  assertNonBlank(objective.code, 'code');
  assertNonBlank(objective.title, 'title');
  assertNonBlank(objective.summary, 'summary');
  assertNonBlank(objective.observableCompetency, 'observableCompetency');

  if (!objective.sl pDimensions?.length) {
    throw new QuestionBlueprintError(
      'OBJECTIVE_INCOMPLETE',
      'The objective must identify at least one relevant Student Learning Profile dimension.',
    );
  }

  if (!objective.knowledgeComponents.length || !objective.skills.length) {
    throw new QuestionBlueprintError(
      'OBJECTIVE_INCOMPLETE',
      'The objective must include knowledge components and skills.',
    );
  }

  assertDifficultyVector(objective.difficultyVector);

  const snapshot = {
    id: objective.id,
    code: objective.code,
    version: objective.version,
    title: objective.title,
    level: objective.level,
    pathway: objective.pathway,
    strand: objective.strand,
    topic: objective.topic,
    subtopic: objective.subtopic,
    officialTopicId: objective.officialTopicId,
    summary: objective.summary,
    observableCompetency: objective.observableCompetency,
    knowledgeComponents: [...objective.knowledgeComponents],
    skills: [...objective.skills],
    prerequisites: [...objective.prerequisites],
    slpDimensions: [...objective.slpDimensions],
    difficultyBaseline: { ...objective.difficultyVector },
    commonMisconceptions: objective.commonMisconceptions.map((item) => ({
      code: item.code,
      title: item.title,
      remediation: item.remediation,
    })),
  };

  const purposeInstructions = [...PURPOSE_INSTRUCTIONS[purpose]];
  const prompt = [
    'Create exactly one original question draft using the supplied objective context.',
    '',
    'OBJECTIVE CONTEXT (authoritative input for this task):',
    JSON.stringify(snapshot, null, 2),
    '',
    `TASK PURPOSE: ${purpose}`,
    ...purposeInstructions.map((instruction) => `- ${instruction}`),
    '',
    'OUTPUT RULES:',
    '- Return JSON matching the supplied response schema and nothing else.',
    '- Return exactly one item in the items array.',
    '- Do not invent question IDs, task-version IDs, variant-family IDs, or publication metadata; these are assigned by the application.',
    '- Use only the supplied SLP dimension identifiers and misconception codes. If no supplied misconception code genuinely applies, return an empty misconceptionCodes array.',
    '- The evaluatorDraft is an untrusted candidate only. It must be independently checked and tested by deterministic server-side code before any use.',
    '- The L0–L3 hint sequence must become progressively more helpful without disclosing the final answer.',
    '- Do not create an L4 hint.',
  ].join('\n');

  return {
    blueprintVersion: QUESTION_BLUEPRINT_VERSION,
    promptVersion: 'question-generation-v1',
    objective: snapshot,
    purpose,
    requirements: {
      itemCount: 1,
      supportedInteractionTypes: ['single_choice', 'numeric_input', 'fraction_input'],
      originalContentOnly: true,
      humanReviewRequired: true,
      publicationStatus: 'unpublished_draft',
      answerEvaluation: 'deterministic_server_side_only',
      hintLevels: ['L0', 'L1', 'L2', 'L3'],
    },
    purposeInstructions,
    safetyAndQualityConstraints: [...BASE_CONSTRAINTS],
    responseSchema: {
      ...RESPONSE_SCHEMA,
      properties: {
        items: {
          ...(RESPONSE_SCHEMA.properties as Record<string, unknown>).items as Record<string, unknown>,
        },
      },
    },
    prompt,
  };
}
