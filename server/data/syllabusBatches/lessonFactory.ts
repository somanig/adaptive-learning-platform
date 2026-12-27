import type {
  AnswerOption,
  DifficultyVector,
  GradeLevel,
  HintLadder,
  InteractionType,
  LearningObjective,
  MathStrand,
  MoeStrand,
  Pathway,
  PracticeItem,
  SlpDimension,
  TaskPurpose,
  VisualModelConfig,
  WorkedStep,
} from '../../../src/types/domain';
import { MOE_SYLLABUS_SOURCE_ID } from '../../../src/data/moeSyllabus2025';

function extractStemNumbers(prompt: string): string[] {
  const matches = prompt.match(/\d+(?:\.\d+)?(?:\/\d+)?/g);
  return matches ? Array.from(new Set(matches)) : [];
}

export interface CompactChoiceOption {
  id: string;
  label: string;
  isCorrect?: boolean;
  misconceptionCode?: string;
  misconceptionSummary?: string;
  tutorNote: string;
}

export interface CompactTaskInput {
  id: string;
  purpose: TaskPurpose;
  interaction: InteractionType;
  prompt: string;
  contextLabel: string;
  canonicalAnswer: string;
  acceptedEquivalents?: string[];
  unit?: string;
  placeholder?: string;
  requireSimplified?: boolean;
  options?: CompactChoiceOption[];
  hints: HintLadder;
  solutionSummary: string;
  keyTakeaway: string;
  slpDimensions: SlpDimension[];
  difficulty: DifficultyVector;
  variantSuffix?: string;
  misconceptionHintsByCode?: Record<string, string>;
}

export interface CompactLessonInput {
  id: string;
  code: string;
  title: string;
  level: GradeLevel;
  pathway: Pathway;
  strand: MathStrand;
  moeStrand: MoeStrand;
  moeSubStrand: string;
  officialTopicId: string;
  officialSyllabusRef: string;
  officialPdfPage: number;
  topic: string;
  subtopic: string;
  estimatedMinutes: number;
  prerequisites: string[];
  summary: string;
  conceptSteps: string[];
  knowledgeComponents: string[];
  skills: string[];
  observableCompetency: string;
  slpDimensions: SlpDimension[];
  difficultyVector: DifficultyVector;
  visual: VisualModelConfig;
  workedExample: {
    problem: string;
    steps: WorkedStep[];
    finalAnswer: string;
  };
  guided: CompactTaskInput[];
  independent: CompactTaskInput[];
  transfer: CompactTaskInput;
  retention: CompactTaskInput;
  misconceptions: {
    code: string;
    title: string;
    remediation: string;
  }[];
  parentHomeActivity: {
    title: string;
    setting: string;
    steps: string;
  };
  scopeNote?: string;
}

function buildPracticeItem(
  objectiveId: string,
  t: CompactTaskInput,
  isTransferVariant?: boolean,
  isRetentionVariant?: boolean,
): PracticeItem {
  const options: AnswerOption[] = (t.options ?? []).map((opt) => ({
    id: opt.id,
    label: opt.label,
    isCorrect: Boolean(opt.isCorrect),
    misconceptionCode: opt.misconceptionCode,
    misconceptionSummary: opt.misconceptionSummary,
    simulatedTutorNote: opt.tutorNote,
  }));

  const evaluatorType =
    t.interaction === 'single_choice'
      ? 'exact_choice'
      : t.interaction === 'fraction_input'
        ? 'deterministic_fraction'
        : 'deterministic_numeric';

  return {
    id: t.id,
    taskVersionId: `${t.id}_v1`,
    variantFamilyId: `fam_${objectiveId}_${t.variantSuffix ?? t.purpose}`,
    purpose: t.purpose,
    interactionType: t.interaction,
    prompt: t.prompt,
    contextLabel: t.contextLabel,
    inputPlaceholder: t.placeholder,
    unitLabel: t.unit,
    options,
    hints: [t.hints.L0, t.hints.L1, t.hints.L2],
    hintLadder: t.hints,
    evaluator: {
      evaluatorId: `eval_${t.id}`,
      evaluatorVersion: '1.0',
      evaluatorType,
      canonicalAnswer: t.canonicalAnswer,
      acceptedEquivalents: t.acceptedEquivalents,
      unit: t.unit,
      allowEquivalentForms: evaluatorType !== 'exact_choice',
      requireSimplified: t.requireSimplified,
      stemAllowedNumbers: extractStemNumbers(t.prompt),
    },
    difficulty: t.difficulty,
    slpDimensions: t.slpDimensions,
    solutionSummary: t.solutionSummary,
    keyTakeaway: t.keyTakeaway,
    isTransferVariant,
    isRetentionVariant,
    misconceptionHintsByCode: t.misconceptionHintsByCode,
  };
}

export function buildSyllabusLesson(input: CompactLessonInput): LearningObjective {
  return {
    id: input.id,
    code: input.code,
    version: '1.0',
    sourceId: MOE_SYLLABUS_SOURCE_ID,
    sourceMappingNote: `Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (${input.officialSyllabusRef}, p. ${input.officialPdfPage}). Not MOE-endorsed; pending qualified educator review.`,
    moeStrand: input.moeStrand,
    moeSubStrand: input.moeSubStrand,
    officialTopicId: input.officialTopicId,
    officialSyllabusRef: input.officialSyllabusRef,
    officialPdfPage: input.officialPdfPage,
    contentOrigin: 'official_syllabus_mapped',
    scopeNote: input.scopeNote,
    title: input.title,
    level: input.level,
    pathway: input.pathway,
    strand: input.strand,
    topic: input.topic,
    subtopic: input.subtopic,
    knowledgeComponents: input.knowledgeComponents,
    skills: input.skills,
    observableCompetency: input.observableCompetency,
    slpDimensions: input.slpDimensions,
    difficultyVector: input.difficultyVector,
    estimatedMinutes: input.estimatedMinutes,
    prerequisites: input.prerequisites,
    summary: input.summary,
    conceptSteps: input.conceptSteps,
    visual: input.visual,
    workedExample: input.workedExample,
    guidedItems: input.guided.map((g) => buildPracticeItem(input.id, g)),
    independentItems: input.independent.map((ind) => buildPracticeItem(input.id, ind)),
    transferItem: buildPracticeItem(input.id, input.transfer, true, false),
    retentionItem: buildPracticeItem(input.id, input.retention, false, true),
    parentHomeActivity: input.parentHomeActivity,
    commonMisconceptions: input.misconceptions,
    initialReviewStatus: 'in_review',
    authorId: 'platform_curriculum_author',
  };
}
