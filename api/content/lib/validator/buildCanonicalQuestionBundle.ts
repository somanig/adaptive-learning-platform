import type {
  LearningObjective,
  MoeSyllabusTopic,
  PracticeItem,
} from '../../types/domain';
import {
  DIFFICULTY_VECTOR_VERSION,
  QUESTION_BANK_SCHEMA_VERSION,
  type CanonicalQuestionBundle,
  type ConfidentialQuestionRecord,
  type LegacyMappingFlag,
  type PublicQuestionRecord,
  type QuestionVersionRecord,
} from '../../types/questionBank';
import { resolveQuarantineAndPublication } from '../questionBankAudit';
import {
  buildContentHashInput,
  cohortKeyForLevelPathway,
  computeDifficultyMetrics,
  computeSha256,
  deriveInstructionalApproaches,
  deriveSourceProvenance,
  mapApprovalToPublicationStatus,
  normalizePromptForFingerprint,
} from './identifiers';
import { validateQuestionInput } from './validateQuestionInput';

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
