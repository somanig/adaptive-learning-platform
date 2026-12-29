import crypto from 'node:crypto';
import type {
  CohortKey,
  ContentLifecycleStatus,
  DifficultyVector,
  GradeLevel,
  LearningObjective,
  MoeSyllabusTopic,
  Pathway,
  PracticeItem,
  SlpDimension,
} from '../../src/types/domain';
import {
  DIFFICULTY_VECTOR_VERSION,
  QUESTION_BANK_SCHEMA_VERSION,
  type CanonicalQuestionBundle,
  type ConfidentialQuestionRecord,
  type DifficultyBand,
  type InstructionalApproachTag,
  type LegacyMappingFlag,
  type PublicationStatus,
  type PublicQuestionRecord,
  type QuestionProvenanceType,
  type QuestionValidationIssue,
  type QuestionValidationResult,
  type QuestionVersionRecord,
  type WorkedExampleCatalogRecord,
} from '../../src/types/questionBank';
import { checkHintForAnswerLeak } from '../../src/lib/aiTutor';
import { evaluateDeterministicAnswer } from '../../src/lib/mathEvaluator';
import {
  applyAuditClassifications,
  resolveQuarantineAndPublication,
} from './questionBankAudit';

const DIFFICULTY_AXES: ReadonlyArray<keyof DifficultyVector> = [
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

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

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

export function toPublicQuestion(bundleOrPublic: PublicQuestionRecord): PublicQuestionRecord {
  return {
    questionId: bundleOrPublic.questionId,
    legacyItemId: bundleOrPublic.legacyItemId,
    taskVersionId: bundleOrPublic.taskVersionId,
    variantFamilyId: bundleOrPublic.variantFamilyId,
    version: bundleOrPublic.version,
    schemaVersion: bundleOrPublic.schemaVersion,
    objectiveId: bundleOrPublic.objectiveId,
    objectiveCode: bundleOrPublic.objectiveCode,
    objectiveTitle: bundleOrPublic.objectiveTitle,
    officialTopicId: bundleOrPublic.officialTopicId,
    microTopicId: bundleOrPublic.microTopicId ?? null,
    officialSyllabusRef: bundleOrPublic.officialSyllabusRef,
    officialPdfPage: bundleOrPublic.officialPdfPage,
    cohort: bundleOrPublic.cohort,
    subject: bundleOrPublic.subject,
    level: bundleOrPublic.level,
    pathway: bundleOrPublic.pathway,
    moeStrand: bundleOrPublic.moeStrand,
    moeSubStrand: bundleOrPublic.moeSubStrand,
    strand: bundleOrPublic.strand,
    topic: bundleOrPublic.topic,
    subtopic: bundleOrPublic.subtopic,
    stem: bundleOrPublic.stem,
    contextLabel: bundleOrPublic.contextLabel,
    format: bundleOrPublic.format,
    optionsPublic: bundleOrPublic.optionsPublic.map((o) => ({ id: o.id, label: o.label })),
    unitLabel: bundleOrPublic.unitLabel,
    inputPlaceholder: bundleOrPublic.inputPlaceholder,
    hintsSafe: {
      L0: bundleOrPublic.hintsSafe.L0,
      L1: bundleOrPublic.hintsSafe.L1,
      L2: bundleOrPublic.hintsSafe.L2,
      L3: bundleOrPublic.hintsSafe.L3,
    },
    difficulty: { ...bundleOrPublic.difficulty },
    difficultyVersion: bundleOrPublic.difficultyVersion,
    difficultyBand: bundleOrPublic.difficultyBand,
    difficultyLevel: bundleOrPublic.difficultyLevel ?? Math.max(1, Math.min(10, Math.round(((bundleOrPublic.difficultyMean - 1) / 3) * 9) + 1)),
    difficultyMean: bundleOrPublic.difficultyMean,
    purpose: bundleOrPublic.purpose,
    instructionalApproaches: [...bundleOrPublic.instructionalApproaches],
    slpDimensions: [...bundleOrPublic.slpDimensions],
    isTransferVariant: bundleOrPublic.isTransferVariant,
    isRetentionVariant: bundleOrPublic.isRetentionVariant,
    transferContext: bundleOrPublic.transferContext,
    retentionRelevance: bundleOrPublic.retentionRelevance,
    sourceProvenance: bundleOrPublic.sourceProvenance,
    contentOrigin: bundleOrPublic.contentOrigin,
    legacyMappingFlag: bundleOrPublic.legacyMappingFlag,
    scopeNote: bundleOrPublic.scopeNote,
    authorOrGeneratorId: bundleOrPublic.authorOrGeneratorId,
    approvalStatus: bundleOrPublic.approvalStatus,
    publicationStatus: bundleOrPublic.publicationStatus,
    quarantineStatus: bundleOrPublic.quarantineStatus ?? 'none',
    requiresHumanReview: Boolean(bundleOrPublic.requiresHumanReview),
    isActive: bundleOrPublic.isActive,
    createdAt: bundleOrPublic.createdAt,
    updatedAt: bundleOrPublic.updatedAt,
  };
}

/**
 * Student HTTP DTO. Internal difficulty calibration is server-only; learner-facing
 * difficulty is rendered as Basic / Medium / Expert by the client presentation layer.
 */
export type StudentDeliveryQuestion = Omit<PublicQuestionRecord, 'difficultyLevel'>;

export function toStudentDeliveryQuestion(
  bundleOrPublic: PublicQuestionRecord,
): StudentDeliveryQuestion {
  const { difficultyLevel: _internalDifficultyLevel, ...studentQuestion } = toPublicQuestion(bundleOrPublic);
  void _internalDifficultyLevel;
  return studentQuestion;
}

export function validateQuestionInput(params: {
  questionId: string;
  objective: LearningObjective;
  item: PracticeItem;
  topicMap: Map<string, MoeSyllabusTopic>;
  collidingSourceItemId: boolean;
  checkedAt: string;
}): QuestionValidationResult {
  const { questionId, objective, item, topicMap, collidingSourceItemId, checkedAt } = params;
  const issues: QuestionValidationIssue[] = [];

  if (!VALID_ID_RE.test(questionId)) {
    issues.push({
      code: 'INVALID_QUESTION_ID',
      severity: 'error',
      field: 'questionId',
      message: `Question ID "${questionId}" violates Firestore safe identifier pattern.`,
    });
  }

  if (!objective.id || !VALID_ID_RE.test(objective.id)) {
    issues.push({
      code: 'INVALID_OBJECTIVE_ID',
      severity: 'error',
      field: 'objectiveId',
      message: `Objective ID "${objective.id}" is missing or malformed.`,
    });
  }

  if (!item.prompt || !item.prompt.trim()) {
    issues.push({
      code: 'EMPTY_PROMPT',
      severity: 'error',
      field: 'stem',
      message: 'Question stem cannot be empty.',
    });
  }

  if (!item.taskVersionId || !item.variantFamilyId) {
    issues.push({
      code: 'MISSING_VERSION_LINEAGE',
      severity: 'error',
      field: 'taskVersionId',
      message: 'Both taskVersionId and variantFamilyId are required.',
    });
  }

  // Objective & syllabus mapping checks
  const syllabusTopic = objective.officialTopicId
    ? topicMap.get(objective.officialTopicId)
    : undefined;
  if (!objective.officialTopicId || !syllabusTopic) {
    issues.push({
      code: 'MISSING_OR_UNKNOWN_SYLLABUS_TOPIC',
      severity: 'warning',
      field: 'officialTopicId',
      message: `Objective ${objective.id} has missing or unknown officialTopicId (${String(objective.officialTopicId)}).`,
    });
  } else if (
    syllabusTopic.level !== objective.level ||
    syllabusTopic.pathway !== objective.pathway
  ) {
    issues.push({
      code: 'COHORT_SYLLABUS_MISMATCH',
      severity: 'warning',
      field: 'cohort',
      message: `Objective cohort ${objective.level}_${objective.pathway} differs from official topic ${syllabusTopic.id} (${syllabusTopic.cohort}).`,
    });
  }

  if (objective.contentOrigin === 'legacy_demo_needs_remapping') {
    issues.push({
      code: 'LEGACY_DEMO_NEEDS_REMAPPING',
      severity: 'warning',
      field: 'legacyMappingFlag',
      message:
        objective.scopeNote ??
        `Objective ${objective.id} is marked legacy_demo_needs_remapping.`,
    });
  }

  if (collidingSourceItemId) {
    issues.push({
      code: 'DUPLICATE_SOURCE_ITEM_ID',
      severity: 'warning',
      field: 'legacyItemId',
      message: `Source item ID "${item.id}" appears on multiple objectives; canonical questionId disambiguated to "${questionId}".`,
    });
  }

  // Difficulty vector checks (all 9 WS02 axes must be 1..4 integers)
  for (const axis of DIFFICULTY_AXES) {
    const val = item.difficulty?.[axis];
    if (val !== 1 && val !== 2 && val !== 3 && val !== 4) {
      issues.push({
        code: 'INVALID_DIFFICULTY_AXIS',
        severity: 'error',
        field: `difficulty.${axis}`,
        message: `Difficulty axis ${axis} must be 1, 2, 3, or 4 (got ${String(val)}).`,
      });
    }
  }

  // Evaluator & answer-key checks
  let evaluatorSmokePassed = false;
  if (!item.evaluator || !item.evaluator.canonicalAnswer || !item.evaluator.canonicalAnswer.trim()) {
    issues.push({
      code: 'MISSING_CANONICAL_ANSWER',
      severity: 'error',
      field: 'evaluator.canonicalAnswer',
      message: 'Evaluator canonicalAnswer is required.',
    });
  } else {
    const evalOutcome = evaluateDeterministicAnswer(
      item.evaluator.canonicalAnswer,
      item.evaluator,
      false,
    );
    evaluatorSmokePassed = evalOutcome.outcome === 'correct' && evalOutcome.score === 1;
    if (!evaluatorSmokePassed) {
      issues.push({
        code: 'EVALUATOR_SMOKE_FAILED',
        severity: 'error',
        field: 'evaluator',
        message: `Evaluator self-check failed for canonicalAnswer "${item.evaluator.canonicalAnswer}": outcome=${evalOutcome.outcome}.`,
      });
    }
  }

  if (item.interactionType === 'single_choice') {
    const correctCount = item.options.filter((o) => o.isCorrect).length;
    if (item.options.length < 2) {
      issues.push({
        code: 'CHOICE_OPTIONS_TOO_FEW',
        severity: 'error',
        field: 'options',
        message: 'Single-choice question must have at least 2 options.',
      });
    }
    if (correctCount !== 1) {
      issues.push({
        code: 'CHOICE_CORRECT_COUNT_INVALID',
        severity: 'error',
        field: 'options',
        message: `Single-choice question must have exactly 1 correct option (found ${correctCount}).`,
      });
    }
  }

  // Hint checks
  if (!Array.isArray(item.hints) || item.hints.length !== 3 || item.hints.some((h) => !h || !h.trim())) {
    issues.push({
      code: 'MALFORMED_RAW_HINTS',
      severity: 'error',
      field: 'hints',
      message: 'Raw hints tuple must contain 3 non-empty strings.',
    });
  } else if (item.hints.some((h) => h.toLowerCase().includes('no hints available'))) {
    issues.push({
      code: 'LEGACY_PLACEHOLDER_HINTS_ARRAY',
      severity: 'warning',
      field: 'hints',
      message: 'Legacy independent item uses placeholder raw hints[]; progressive hintsSafe sourced from hintLadder.L0..L3.',
    });
  }

  const levels = ['L0', 'L1', 'L2', 'L3', 'L4'] as const;
  for (const lvl of levels) {
    const text = item.hintLadder?.[lvl];
    if (!text || !text.trim()) {
      issues.push({
        code: 'MISSING_HINT_LADDER_LEVEL',
        severity: 'error',
        field: `hintLadder.${lvl}`,
        message: `Hint ladder level ${lvl} is missing or empty.`,
      });
    } else if (lvl !== 'L4' && item.evaluator?.canonicalAnswer) {
      const numericLevel = Number(lvl.slice(1)) as 0 | 1 | 2 | 3;
      const leak = checkHintForAnswerLeak(
        text,
        item.evaluator.canonicalAnswer,
        numericLevel,
        item.prompt,
      );
      if (leak.leaked) {
        issues.push({
          code: 'HINT_ANSWER_LEAK_WARNING',
          severity: 'warning',
          field: `hintLadder.${lvl}`,
          message: `L${numericLevel} hint triggered leak guard (${leak.reason}).`,
        });
      }
    }
  }

  if (!item.solutionSummary || !item.solutionSummary.trim()) {
    issues.push({
      code: 'MISSING_WORKED_SOLUTION',
      severity: 'error',
      field: 'solutionSummary',
      message: 'Worked solution summary is required.',
    });
  }

  const auditedIssues = applyAuditClassifications(questionId, issues);
  const errorCount = auditedIssues.filter((i) => i.severity === 'error').length;
  const warningCount = auditedIssues.filter((i) => i.severity === 'warning').length;
  const baseLifecycle = mapApprovalToPublicationStatus(objective.initialReviewStatus);
  const quarantine = resolveQuarantineAndPublication({
    questionId,
    basePublicationStatus: baseLifecycle.publicationStatus,
    baseIsActive: baseLifecycle.isActive,
    contentOrigin: objective.contentOrigin,
    issues: auditedIssues,
  });

  return {
    questionId,
    legacyItemId: item.id,
    objectiveId: objective.id,
    isValid: errorCount === 0,
    hasWarnings: warningCount > 0,
    errorCount,
    warningCount,
    issues: auditedIssues,
    evaluatorSmokePassed,
    quarantineStatus: quarantine.quarantineStatus,
    quarantineReason: quarantine.quarantineReason,
    requiresHumanReview: quarantine.requiresHumanReview,
    checkedAt,
  };
}

export function buildCanonicalQuestionBundle(params: {
  questionId: string;
  objective: LearningObjective;
  item: PracticeItem;
  topicMap: Map<string, MoeSyllabusTopic>;
  collidingSourceItemId: boolean;
  collisionGroupQuestionIds: string[];
  timestampIso: string;
}): CanonicalQuestionBundle {
  const {
    questionId,
    objective,
    item,
    topicMap,
    collidingSourceItemId,
    collisionGroupQuestionIds,
    timestampIso,
  } = params;

  const cohort = cohortKeyForLevelPathway(objective.level, objective.pathway);
  const { mean: difficultyMean, band: difficultyBand } = computeDifficultyMetrics(item.difficulty);
  const sourceProvenance = deriveSourceProvenance(objective);
  const legacyMappingFlag: LegacyMappingFlag =
    objective.contentOrigin === 'legacy_demo_needs_remapping'
      ? 'legacy_demo_needs_remapping'
      : objective.contentOrigin === 'temp_demo'
      ? 'temp_demo'
      : 'none';

  const validationRecord = validateQuestionInput({
    questionId,
    objective,
    item,
    topicMap,
    collidingSourceItemId,
    checkedAt: timestampIso,
  });

  const baseLifecycle = mapApprovalToPublicationStatus(objective.initialReviewStatus);
  const quarantine = resolveQuarantineAndPublication({
    questionId,
    basePublicationStatus: baseLifecycle.publicationStatus,
    baseIsActive: baseLifecycle.isActive,
    contentOrigin: objective.contentOrigin,
    issues: validationRecord.issues,
  });
  const publicationStatus = quarantine.publicationStatus;
  const isActive = quarantine.isActive;

  const contentHash = computeSha256(buildContentHashInput(objective, item));
  const stemNormalizedHash = computeSha256(normalizePromptForFingerprint(item.prompt));
  const canonicalVersion = objective.version.includes('.')
    ? objective.version.split('.').length === 2
      ? `${objective.version}.0`
      : objective.version
    : `${objective.version}.0.0`;

  const publicRecord: PublicQuestionRecord = {
    questionId,
    legacyItemId: item.id,
    taskVersionId: item.taskVersionId,
    variantFamilyId: item.variantFamilyId,
    version: canonicalVersion,
    schemaVersion: QUESTION_BANK_SCHEMA_VERSION,
    objectiveId: objective.id,
    objectiveCode: objective.code,
    objectiveTitle: objective.title,
    officialTopicId: objective.officialTopicId ?? null,
    microTopicId: item.microTopicId ?? null,
    officialSyllabusRef: objective.officialSyllabusRef ?? null,
    officialPdfPage: objective.officialPdfPage ?? null,
    cohort,
    subject: 'Mathematics',
    level: objective.level,
    pathway: objective.pathway,
    moeStrand: objective.moeStrand ?? null,
    moeSubStrand: objective.moeSubStrand ?? null,
    strand: objective.strand,
    topic: objective.topic,
    subtopic: objective.subtopic,
    stem: item.prompt,
    contextLabel: item.contextLabel,
    format: item.interactionType,
    optionsPublic: item.options.map((o) => ({ id: o.id, label: o.label })),
    unitLabel: item.unitLabel ?? null,
    inputPlaceholder: item.inputPlaceholder ?? null,
    hintsSafe: {
      L0: item.hintLadder.L0,
      L1: item.hintLadder.L1,
      L2: item.hintLadder.L2,
      L3: item.hintLadder.L3,
    },
    difficulty: { ...item.difficulty },
    difficultyVersion: DIFFICULTY_VECTOR_VERSION,
    difficultyBand,
    difficultyLevel: Math.max(1, Math.min(10, Math.round(((difficultyMean - 1) / 3) * 9) + 1)),
    difficultyMean,
    purpose: item.purpose,
    instructionalApproaches: deriveInstructionalApproaches(item, item.slpDimensions),
    slpDimensions: [...item.slpDimensions],
    isTransferVariant: Boolean(item.isTransferVariant || item.purpose === 'transfer'),
    isRetentionVariant: Boolean(item.isRetentionVariant || item.purpose === 'retention_check'),
    transferContext:
      item.isTransferVariant || item.purpose === 'transfer'
        ? `${objective.topic} — ${item.contextLabel}`
        : null,
    retentionRelevance:
      item.isRetentionVariant || item.purpose === 'retention_check'
        ? `${objective.topic} retrieval check`
        : null,
    sourceProvenance,
    contentOrigin: objective.contentOrigin ?? 'temp_demo',
    legacyMappingFlag,
    scopeNote: objective.scopeNote ?? null,
    authorOrGeneratorId: objective.authorId ?? 'demo_author_seed',
    approvalStatus: objective.initialReviewStatus,
    publicationStatus,
    quarantineStatus: quarantine.quarantineStatus,
    requiresHumanReview: quarantine.requiresHumanReview,
    isActive,
    createdAt: timestampIso,
    updatedAt: timestampIso,
  };

  const correctOptionIds = item.options.filter((o) => o.isCorrect).map((o) => o.id);
  const misconceptionIds = Array.from(
    new Set([
      ...item.options.map((o) => o.misconceptionCode).filter((v): v is string => Boolean(v)),
      ...Object.keys(item.misconceptionHintsByCode ?? {}),
    ]),
  );

  const confidentialRecord: ConfidentialQuestionRecord = {
    questionId,
    legacyItemId: item.id,
    objectiveId: objective.id,
    version: canonicalVersion,
    schemaVersion: QUESTION_BANK_SCHEMA_VERSION,
    canonicalAnswer: item.evaluator.canonicalAnswer,
    acceptedEquivalents: [...(item.evaluator.acceptedEquivalents ?? [])],
    correctOptionIds,
    optionsConfidential: item.options.map((o) => ({ ...o })),
    evaluator: {
      ...item.evaluator,
      acceptedEquivalents: item.evaluator.acceptedEquivalents
        ? [...item.evaluator.acceptedEquivalents]
        : undefined,
      stemAllowedNumbers: item.evaluator.stemAllowedNumbers
        ? [...item.evaluator.stemAllowedNumbers]
        : undefined,
    },
    rawHintsArray: [...item.hints] as [string, string, string],
    hintLadder: { ...item.hintLadder },
    workedSolution: item.solutionSummary,
    keyTakeaway: item.keyTakeaway,
    explanation: item.solutionSummary,
    misconceptionIds,
    misconceptionHintsByCode: { ...(item.misconceptionHintsByCode ?? {}) },
    duplicateMetadata: {
      contentHash,
      stemNormalizedHash,
      collidingSourceItemId,
      collisionGroupQuestionIds,
    },
    validationSummary: {
      isValid: validationRecord.isValid,
      hasWarnings: validationRecord.hasWarnings,
      errorCount: validationRecord.errorCount,
      warningCount: validationRecord.warningCount,
      evaluatorSmokePassed: validationRecord.evaluatorSmokePassed,
      issueCodes: validationRecord.issues.map((i) => i.code),
      quarantineStatus: quarantine.quarantineStatus,
      quarantineReason: quarantine.quarantineReason,
      requiresHumanReview: quarantine.requiresHumanReview,
    },
    reviewerNotes:
      quarantine.quarantineReason ??
      (legacyMappingFlag === 'legacy_demo_needs_remapping'
        ? `Legacy placement alert: ${objective.scopeNote ?? 'verify cohort mapping'}`
        : 'Migrated verbatim from curated baseline seed corpus.'),
    migratedFrom: {
      sourceRegistry: 'CURRICULUM_OBJECTIVES',
      objectiveId: objective.id,
      itemId: item.id,
      objectiveContentOrigin: objective.contentOrigin ?? 'temp_demo',
    },
    createdAt: timestampIso,
    updatedAt: timestampIso,
  };

  const safeVersionSlug = canonicalVersion.replace(/[^a-zA-Z0-9_-]/g, '_');
  const versionRecord: QuestionVersionRecord = {
    versionDocId: `${questionId}__v${safeVersionSlug}`,
    questionId,
    legacyItemId: item.id,
    objectiveId: objective.id,
    version: canonicalVersion,
    schemaVersion: QUESTION_BANK_SCHEMA_VERSION,
    contentHash,
    approvalStatus: objective.initialReviewStatus,
    publicationStatus,
    changeSummary: 'Phase 1 baseline migration from CURRICULUM_OBJECTIVES',
    actorId: 'phase1_migration_engine',
    publicSnapshot: publicRecord,
    confidentialSnapshot: confidentialRecord,
    createdAt: timestampIso,
  };

  return {
    publicRecord,
    confidentialRecord,
    versionRecord,
    validationRecord,
  };
}

export function buildWorkedExampleCatalogRecord(
  objective: LearningObjective,
  timestampIso: string,
): WorkedExampleCatalogRecord | null {
  if (!objective.workedExample || !objective.workedExample.problem) {
    return null;
  }
  const { publicationStatus } = mapApprovalToPublicationStatus(objective.initialReviewStatus);
  return {
    workedExampleId: `we_${objective.id}`,
    objectiveId: objective.id,
    officialTopicId: objective.officialTopicId ?? null,
    cohort: cohortKeyForLevelPathway(objective.level, objective.pathway),
    level: objective.level,
    pathway: objective.pathway,
    topic: objective.topic,
    problem: objective.workedExample.problem,
    steps: objective.workedExample.steps.map((s) => ({ ...s })),
    finalAnswer: objective.workedExample.finalAnswer,
    approvalStatus: objective.initialReviewStatus,
    publicationStatus,
    createdAt: timestampIso,
    updatedAt: timestampIso,
  };
}
