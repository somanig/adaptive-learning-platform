import crypto from 'node:crypto';
import type {
  CohortKey,
  ContentLifecycleStatus,
  DifficultyVector,
  GradeLevel,
  LearningObjective,
  Pathway,
  PracticeItem,
  SlpDimension,
} from '../../types/domain';
import {
  QUESTION_BANK_SCHEMA_VERSION,
  type DifficultyBand,
  type InstructionalApproachTag,
  type PublicationStatus,
  type QuestionProvenanceType,
} from '../../types/questionBank';

export const DIFFICULTY_AXES: ReadonlyArray<keyof DifficultyVector> = [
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

export function cohortKeyForLevelPathway(level: GradeLevel, pathway: Pathway): CohortKey {
  if (level === 'P5') {
    return pathway === 'Foundation' ? 'P5_Foundation' : 'P5_Standard';
  }
  if (level === 'P6') {
    return pathway === 'Foundation' ? 'P6_Foundation' : 'P6_Standard';
  }
  return level;
}

export function computeDifficultyMetrics(vector: DifficultyVector): {
  mean: number;
  band: DifficultyBand;
} {
  const sum = DIFFICULTY_AXES.reduce((acc, key) => acc + Number(vector[key] ?? 2), 0);
  const mean = Math.round((sum / DIFFICULTY_AXES.length) * 100) / 100;
  const band: DifficultyBand =
    mean <= 1.75 ? 'foundational' : mean <= 2.65 ? 'standard' : 'stretch';
  return { mean, band };
}

export function deriveInstructionalApproaches(
  item: PracticeItem,
  slpDimensions: SlpDimension[],
): InstructionalApproachTag[] {
  const tags = new Set<InstructionalApproachTag>();
  if (slpDimensions.includes('conceptual_understanding')) tags.add('conceptual_understanding');
  if (slpDimensions.includes('procedural_fluency')) tags.add('procedural_fluency');
  if (slpDimensions.includes('logical_reasoning')) tags.add('mathematical_reasoning');
  if (slpDimensions.includes('multi_step_problem_solving')) tags.add('multi_step_problem_solving');
  if (slpDimensions.includes('problem_interpretation')) tags.add('real_world_application');
  if (item.purpose === 'transfer' || item.isTransferVariant) tags.add('transfer_unfamiliar_context');
  if (item.purpose === 'retention_check' || item.isRetentionVariant) tags.add('retention_retrieval');
  if (item.options.some((o) => Boolean(o.misconceptionCode))) tags.add('error_identification');
  if (tags.size === 0) tags.add('conceptual_understanding');
  return Array.from(tags);
}

export function mapApprovalToPublicationStatus(
  approvalStatus: ContentLifecycleStatus,
): { publicationStatus: PublicationStatus; isActive: boolean } {
  switch (approvalStatus) {
    case 'approved_published':
      return { publicationStatus: 'published', isActive: true };
    case 'retired':
      return { publicationStatus: 'retired', isActive: false };
    case 'superseded':
      return { publicationStatus: 'superseded', isActive: false };
    default:
      return { publicationStatus: 'unpublished_draft', isActive: true };
  }
}

export function deriveSourceProvenance(obj: LearningObjective): QuestionProvenanceType {
  if (obj.authorId === 'ai_generated_question_bank') {
    return 'ai_generated';
  }
  if (obj.authorId === 'demo_author_seed') {
    return 'legacy_seed_curated';
  }
  if (
    obj.authorId === 'demo_author_syllabus25' ||
    obj.authorId === 'platform_curriculum_author'
  ) {
    return 'syllabus_2025_curated';
  }
  return 'reviewer_authored';
}

export function normalizePromptForFingerprint(prompt: string): string {
  return prompt
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9:/%$.+\-×÷= ]/g, '')
    .trim();
}

export function computeSha256(value: unknown): string {
  const payload = typeof value === 'string' ? value : JSON.stringify(value);
  return crypto.createHash('sha256').update(payload).digest('hex');
}

export function buildContentHashInput(obj: LearningObjective, item: PracticeItem): Record<string, unknown> {
  return {
    schemaVersion: QUESTION_BANK_SCHEMA_VERSION,
    objectiveId: obj.id,
    officialTopicId: obj.officialTopicId ?? null,
    level: obj.level,
    pathway: obj.pathway,
    legacyItemId: item.id,
    taskVersionId: item.taskVersionId,
    variantFamilyId: item.variantFamilyId,
    purpose: item.purpose,
    interactionType: item.interactionType,
    prompt: item.prompt,
    options: item.options.map((o) => ({ id: o.id, label: o.label, isCorrect: o.isCorrect })),
    canonicalAnswer: item.evaluator.canonicalAnswer,
    acceptedEquivalents: item.evaluator.acceptedEquivalents ?? [],
    hintLadder: item.hintLadder,
    solutionSummary: item.solutionSummary,
    difficulty: item.difficulty,
  };
}
