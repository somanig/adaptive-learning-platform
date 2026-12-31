import type { PublicQuestionRecord } from '../../types/questionBank';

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
