import type {
  AnswerOption,
  CohortKey,
  ContentLifecycleStatus,
  ContentOrigin,
  DifficultyVector,
  EvaluatorSpec,
  GradeLevel,
  HintLadder,
  InteractionType,
  MathStrand,
  MoeStrand,
  Pathway,
  SlpDimension,
  TaskPurpose,
  WorkedStep,
} from './domain';

export const QUESTION_BANK_SCHEMA_VERSION = '1.0.0' as const;
export const DIFFICULTY_VECTOR_VERSION = 'ws02-9axis-v1' as const;

export type QuestionSubject = 'Mathematics';

export type QuestionFormat = InteractionType;
export type QuestionPurpose = TaskPurpose;

export type DifficultyBand = 'foundational' | 'standard' | 'stretch';

export type InstructionalApproachTag =
  | 'conceptual_understanding'
  | 'procedural_fluency'
  | 'mathematical_reasoning'
  | 'multi_step_problem_solving'
  | 'real_world_application'
  | 'error_identification'
  | 'transfer_unfamiliar_context'
  | 'retention_retrieval';

export type PublicationStatus =
  | 'unpublished_draft'
  | 'published'
  | 'retired'
  | 'superseded';

export type QuarantineStatus =
  | 'none'
  | 'quarantined_hint_leak'
  | 'quarantined_human_review'
  | 'quarantined_legacy_mapping';

export type HintWarningClassification =
  | 'genuine_leak'
  | 'false_positive'
  | 'ambiguous_human_review';

export type QuestionProvenanceType =
  | 'legacy_seed_curated'
  | 'syllabus_2025_curated'
  | 'reviewer_authored'
  | 'ai_generated';

export type LegacyMappingFlag =
  | 'none'
  | 'legacy_demo_needs_remapping'
  | 'temp_demo';

export type ValidationSeverity = 'error' | 'warning';

export interface QuestionValidationIssue {
  code: string;
  severity: ValidationSeverity;
  field: string;
  message: string;
  auditClassification?: HintWarningClassification;
  auditRationale?: string;
}

export interface QuestionValidationResult {
  questionId: string;
  legacyItemId: string;
  objectiveId: string;
  isValid: boolean;
  hasWarnings: boolean;
  errorCount: number;
  warningCount: number;
  issues: QuestionValidationIssue[];
  evaluatorSmokePassed: boolean;
  quarantineStatus: QuarantineStatus;
  quarantineReason: string | null;
  requiresHumanReview: boolean;
  checkedAt: string;
}

export interface PublicAnswerOption {
  id: string;
  label: string;
}

export interface PublicHintSequence {
  L0: string;
  L1: string;
  L2: string;
  L3: string;
}

/**
 * Student-safe public question bank document (`questionBankPublic/{questionId}`).
 * Intentionally excludes canonicalAnswer, acceptedEquivalents, options[].isCorrect,
 * evaluator internals, L4 worked solutions, validation internals, duplicate hashes,
 * embeddings, generation job metadata, and internal reviewer notes.
 */
export interface PublicQuestionRecord {
  questionId: string;
  legacyItemId: string;
  taskVersionId: string;
  variantFamilyId: string;
  version: string;
  schemaVersion: typeof QUESTION_BANK_SCHEMA_VERSION;
  objectiveId: string;
  objectiveCode: string;
  objectiveTitle: string;
  officialTopicId: string | null;
  /** Stable fine-grained taxonomy ID; nullable for legacy records pending mapping. */
  microTopicId?: string | null;
  officialSyllabusRef: string | null;
  officialPdfPage: number | null;
  cohort: CohortKey;
  subject: QuestionSubject;
  level: GradeLevel;
  pathway: Pathway;
  moeStrand: MoeStrand | null;
  moeSubStrand: string | null;
  strand: MathStrand;
  topic: string;
  subtopic: string;
  stem: string;
  contextLabel: string;
  format: QuestionFormat;
  optionsPublic: PublicAnswerOption[];
  unitLabel: string | null;
  inputPlaceholder: string | null;
  hintsSafe: PublicHintSequence;
  difficulty: DifficultyVector;
  difficultyVersion: typeof DIFFICULTY_VECTOR_VERSION;
  difficultyBand: DifficultyBand;
  /** Overall calibrated question difficulty on a 1–10 scale. Optional only for legacy records pending migration. */
  difficultyLevel?: number;
  difficultyMean: number;
  purpose: QuestionPurpose;
  instructionalApproaches: InstructionalApproachTag[];
  slpDimensions: SlpDimension[];
  isTransferVariant: boolean;
  isRetentionVariant: boolean;
  transferContext: string | null;
  retentionRelevance: string | null;
  sourceProvenance: QuestionProvenanceType;
  contentOrigin: ContentOrigin;
  legacyMappingFlag: LegacyMappingFlag;
  scopeNote: string | null;
  authorOrGeneratorId: string;
  approvalStatus: ContentLifecycleStatus;
  publicationStatus: PublicationStatus;
  quarantineStatus: QuarantineStatus;
  requiresHumanReview: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Stripped student-facing question DTO produced exclusively from published,
 * active, non-quarantined Question Bank records.
 * Strictly excludes canonical answers, accepted equivalents, evaluator specs,
 * L4 hints, worked solutions, reviewer notes, internal confidence scores,
 * and quarantine/review statuses.
 */
export interface StudentDeliveredQuestion {
  questionId: string;
  legacyItemId: string;
  taskVersionId: string;
  variantFamilyId: string;
  questionVersion: string;
  objectiveId: string;
  objectiveCode: string;
  objectiveTitle: string;
  officialTopicId: string | null;
  microTopicId?: string | null;
  cohort: CohortKey;
  subject: QuestionSubject;
  level: GradeLevel;
  pathway: Pathway;
  strand: MathStrand;
  topic: string;
  subtopic: string;
  stem: string;
  contextLabel: string;
  format: QuestionFormat;
  optionsPublic: PublicAnswerOption[];
  unitLabel: string | null;
  inputPlaceholder: string | null;
  hintsSafe: PublicHintSequence;
  difficulty: DifficultyVector;
  difficultyVersion: typeof DIFFICULTY_VECTOR_VERSION;
  difficultyBand: DifficultyBand;
  /** Learner-facing band only; the internal 1–10 calibration is never sent to the student. */
  studentDifficultyBand: 'Basic' | 'Medium' | 'Expert';
  difficultyMean: number;
  purpose: QuestionPurpose;
  instructionalApproaches: InstructionalApproachTag[];
  slpDimensions: SlpDimension[];
  isTransferVariant: boolean;
  isRetentionVariant: boolean;
  source: 'firestore' | 'injected_store' | 'static_fallback';
  deliveredAt: string;
}

export interface DuplicateFingerprintMetadata {
  contentHash: string;
  stemNormalizedHash: string;
  collidingSourceItemId: boolean;
  collisionGroupQuestionIds: string[];
}

/**
 * Confidential answer key, evaluator, worked solution, validation & governance record
 * (`questionBankConfidential/{questionId}`). Accessible only server-side or to verified
 * reviewers/administrators — never served to students or parents.
 */
export interface ConfidentialQuestionRecord {
  questionId: string;
  legacyItemId: string;
  objectiveId: string;
  version: string;
  schemaVersion: typeof QUESTION_BANK_SCHEMA_VERSION;
  /** Exact authored 1–10 calibration; server-side only and omitted from student DTOs. */
  internalDifficultyLevel?: number;
  canonicalAnswer: string;
  acceptedEquivalents: string[];
  correctOptionIds: string[];
  optionsConfidential: AnswerOption[];
  evaluator: EvaluatorSpec;
  rawHintsArray: [string, string, string];
  hintLadder: HintLadder;
  workedSolution: string;
  keyTakeaway: string;
  explanation: string;
  misconceptionIds: string[];
  misconceptionHintsByCode: Record<string, string>;
  duplicateMetadata: DuplicateFingerprintMetadata;
  validationSummary: {
    isValid: boolean;
    hasWarnings: boolean;
    errorCount: number;
    warningCount: number;
    evaluatorSmokePassed: boolean;
    issueCodes: string[];
    quarantineStatus: QuarantineStatus;
    quarantineReason: string | null;
    requiresHumanReview: boolean;
  };
  reviewerNotes: string;
  migratedFrom: {
    sourceRegistry: string;
    objectiveId: string;
    itemId: string;
    objectiveContentOrigin: ContentOrigin;
  };
  createdAt: string;
  updatedAt: string;
}

/**
 * Immutable versioned snapshot (`questionBankVersions/{versionDocId}`).
 * Reviewer / Admin / Server access only.
 */
export interface QuestionVersionRecord {
  versionDocId: string;
  questionId: string;
  legacyItemId: string;
  objectiveId: string;
  version: string;
  schemaVersion: typeof QUESTION_BANK_SCHEMA_VERSION;
  contentHash: string;
  approvalStatus: ContentLifecycleStatus;
  publicationStatus: PublicationStatus;
  changeSummary: string;
  actorId: string;
  publicSnapshot: PublicQuestionRecord;
  confidentialSnapshot: ConfidentialQuestionRecord;
  createdAt: string;
}

/**
 * Separate catalog entry for the 94 instructional Worked Examples on LearningObjective
 * (`questionBankWorkedExamples/{objectiveId}`). Explicitly excluded from the 444 question count.
 */
export interface WorkedExampleCatalogRecord {
  workedExampleId: string;
  objectiveId: string;
  officialTopicId: string | null;
  cohort: CohortKey;
  level: GradeLevel;
  pathway: Pathway;
  topic: string;
  problem: string;
  steps: WorkedStep[];
  finalAnswer: string;
  approvalStatus: ContentLifecycleStatus;
  publicationStatus: PublicationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CanonicalQuestionBundle {
  publicRecord: PublicQuestionRecord;
  confidentialRecord: ConfidentialQuestionRecord;
  versionRecord: QuestionVersionRecord;
  validationRecord: QuestionValidationResult;
}

export interface QuestionBankQueryFilter {
  cohort?: CohortKey;
  level?: GradeLevel;
  pathway?: Pathway;
  subject?: QuestionSubject;
  officialTopicId?: string;
  microTopicId?: string;
  topic?: string;
  objectiveId?: string;
  purpose?: QuestionPurpose;
  format?: QuestionFormat;
  difficultyBand?: DifficultyBand;
  publicationStatus?: PublicationStatus;
  approvalStatus?: ContentLifecycleStatus;
  includeUnpublished?: boolean;
  limit?: number;
  cursor?: string | null;
}

export interface PaginatedQuestionBankResult<T = PublicQuestionRecord> {
  items: T[];
  totalMatched: number;
  pageSize: number;
  nextCursor: string | null;
  hasMore: boolean;
  source: 'firestore' | 'static_fallback' | 'injected_store';
  fallbackReason?: string;
}

export interface DuplicateSourceItemGroup {
  legacyItemId: string;
  occurrences: {
    questionId: string;
    objectiveId: string;
    officialTopicId: string | null;
    cohort: CohortKey;
    promptPreview: string;
  }[];
}

export interface LegacyOrFlaggedObjectiveReport {
  objectiveId: string;
  level: GradeLevel;
  pathway: Pathway;
  officialTopicId: string | null;
  contentOrigin: ContentOrigin;
  flagReason: string;
  recommendedTargetCohort?: CohortKey;
  recommendedTargetTopicId?: string;
  affectedQuestionIds: string[];
}

export interface HintAuditDecisionRecord {
  questionId: string;
  hintField: 'hintLadder.L0' | 'hintLadder.L1' | 'hintLadder.L2' | 'hintLadder.L3';
  classification: HintWarningClassification;
  quarantine: boolean;
  rationale: string;
}

export interface QuestionBankMigrationReport {
  runId: string;
  dryRun: boolean;
  executedAt: string;
  schemaVersion: typeof QUESTION_BANK_SCHEMA_VERSION;
  targetFirebaseProjectId: string | null;
  targetFirestoreDatabaseId: string | null;
  storageTarget: 'firestore' | 'injected_store' | 'dry_run_only';
  counts: {
    totalObjectivesScanned: number;
    totalOfficialTopicsCovered: number;
    totalQuestionsExtracted: number;
    totalGuidedQuestions: number;
    totalIndependentQuestions: number;
    totalTransferQuestions: number;
    totalRetentionQuestions: number;
    workedExamplesCountSeparate: number;
    validQuestionsCount: number;
    invalidQuestionsCount: number;
    questionsWithWarningsCount: number;
    quarantinedQuestionsCount: number;
    publishedStudentSafeCount: number;
    duplicateSourceItemIdGroupsCount: number;
    exactContentDuplicatesCount: number;
    nearDuplicatePromptsCount: number;
    legacyFlaggedObjectivesCount: number;
    createdCount: number;
    updatedCount: number;
    unchangedSkippedCount: number;
  };
  byCohort: Record<string, number>;
  byPurpose: Record<string, number>;
  byFormat: Record<string, number>;
  byApprovalStatus: Record<string, number>;
  byPublicationStatus: Record<string, number>;
  byQuarantineStatus: Record<string, number>;
  hintAuditSummary: {
    totalHintLeakWarnings: number;
    genuineLeakCount: number;
    falsePositiveCount: number;
    ambiguousHumanReviewCount: number;
    quarantinedQuestionIds: string[];
    humanReviewRequiredQuestionIds: string[];
  };
  duplicateSourceItemIds: DuplicateSourceItemGroup[];
  exactContentDuplicates: { contentHash: string; questionIds: string[] }[];
  nearDuplicatePrompts: { stemNormalizedHash: string; questionIds: string[] }[];
  flaggedLegacyRecords: LegacyOrFlaggedObjectiveReport[];
  invalidRecords: QuestionValidationResult[];
  warningRecordsSummary: {
    questionId: string;
    objectiveId: string;
    warningCodes: string[];
  }[];
  reconciliation: {
    sourceCountMatchesMigratedCount: boolean;
    allSourceObjectivesAccountedFor: boolean;
    allContentHashesVerified: boolean;
    mismatches: string[];
  };
}
