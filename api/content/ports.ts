import type {
  CanonicalQuestionBundle,
  ConfidentialQuestionRecord,
  DifficultyBand,
  PaginatedQuestionBankResult,
  PublicationStatus,
  PublicQuestionRecord,
  QuestionBankMigrationReport,
  QuestionBankQueryFilter,
  QuestionFormat,
  QuestionPurpose,
  QuestionValidationResult,
  QuestionVersionRecord,
  WorkedExampleCatalogRecord,
} from './types/questionBank';
import type {
  CohortKey,
  ContentLifecycleStatus,
  GradeLevel,
  Pathway,
} from './types/domain';

export type ContentSource = 'bank' | 'generated';
export type ContentItemStatus = 'draft' | 'in_review' | 'approved' | 'released' | 'retired';
export type ReviewDecision = 'approve' | 'reject' | 'needs_changes';

export interface ContentItem {
  id: string;
  objectiveId: string;
  source: ContentSource;
  difficulty: number;
  stem: string;
  format: string;
  status: ContentItemStatus;
  version: number;
}

export interface ItemReview {
  itemId: string;
  reviewerId: string;
  decision: ReviewDecision;
  notes: string;
  at: string;
}

export interface ContentRelease {
  id: string;
  objectiveId: string | null;
  itemIds: readonly string[];
  releasedBy: string;
  at: string;
}

export interface GeneratedItem {
  id: string;
  objectiveId: string;
  generatorVersion: string;
  seedParams: Readonly<Record<string, string | number | boolean | null>>;
  flagged: boolean;
  servedCount: number;
}

export interface NormalizedQuestionBankQuery {
  cohort?: CohortKey;
  level?: GradeLevel;
  pathway?: Pathway;
  subject?: 'Mathematics';
  officialTopicId?: string;
  topic?: string;
  objectiveId?: string;
  purpose?: QuestionPurpose;
  format?: QuestionFormat;
  difficultyBand?: DifficultyBand;
  publicationStatus?: PublicationStatus;
  approvalStatus?: ContentLifecycleStatus;
  includeUnpublished: boolean;
  limit: number;
  cursor: string | null;
}

export interface UpsertBatchSummary {
  createdCount: number;
  updatedCount: number;
  unchangedSkippedCount: number;
  workedExamplesWrittenCount: number;
}

export interface ValidationRecordQueryOptions {
  onlyInvalid?: boolean;
  onlyWarnings?: boolean;
  limit?: number;
  cursor?: string | null;
}

export interface WorkedExampleQueryFilter {
  cohort?: CohortKey;
  objectiveId?: string;
  includeUnpublished?: boolean;
  limit?: number;
  cursor?: string | null;
}

export interface ContentStore {
  readonly sourceKind: 'injected_store';

  getItem(id: string): Promise<ContentItem | null>;
  listItems(objectiveId?: string): Promise<ContentItem[]>;
  putItem(item: ContentItem): Promise<void>;
  listReviews(itemId: string): Promise<ItemReview[]>;
  putReview(review: ItemReview): Promise<void>;
  putReviewIfAbsent(review: ItemReview): Promise<boolean>;
  listReleases(objectiveId?: string): Promise<ContentRelease[]>;
  putRelease(release: ContentRelease): Promise<void>;
  getGeneratedItem(id: string): Promise<GeneratedItem | null>;
  listGeneratedItems(objectiveId?: string): Promise<GeneratedItem[]>;
  putGeneratedItem(item: GeneratedItem): Promise<void>;

  queryPublic(
    filter: NormalizedQuestionBankQuery,
    allowUnpublished: boolean,
  ): Promise<PaginatedQuestionBankResult<PublicQuestionRecord>>;
  getPublicById(questionId: string, allowUnpublished: boolean): Promise<PublicQuestionRecord | null>;
  getConfidentialById(questionId: string): Promise<ConfidentialQuestionRecord | null>;
  listVersionsByQuestionId(questionId: string, limit?: number): Promise<QuestionVersionRecord[]>;
  getValidationById(questionId: string): Promise<QuestionValidationResult | null>;
  queryValidationRecords(
    options: ValidationRecordQueryOptions,
  ): Promise<PaginatedQuestionBankResult<QuestionValidationResult>>;
  queryWorkedExamples(
    filter: WorkedExampleQueryFilter,
  ): Promise<PaginatedQuestionBankResult<WorkedExampleCatalogRecord>>;
  getMigrationReportById(runId: string): Promise<QuestionBankMigrationReport | null>;
  listLatestMigrationReports(limit?: number): Promise<QuestionBankMigrationReport[]>;
  upsertBundlesIdempotent(params: {
    bundles: CanonicalQuestionBundle[];
    workedExamples: WorkedExampleCatalogRecord[];
    report: QuestionBankMigrationReport;
  }): Promise<UpsertBatchSummary>;
}

export type { QuestionBankQueryFilter };
