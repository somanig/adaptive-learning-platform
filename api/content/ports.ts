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
export type ContentActorRole = 'student' | 'guardian' | 'reviewer' | 'admin';

export interface ContentActor {
  id: string;
  role: ContentActorRole;
}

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
  reviewPass: number;
  contentHash: string;
}

export type ReviewEventAction = 'submit' | 'signoff' | 'batch_signoff' | 'withdraw';

export interface ReviewEvent {
  id: string;
  objectiveId: string;
  itemId: string | null;
  actorId: string;
  action: ReviewEventAction;
  at: string;
  details: Readonly<Record<string, string | number | boolean | null>>;
}

export type ReleaseAuditAction = 'release' | 'withdraw';

export interface ContentReleaseAudit {
  id: string;
  /** Monotonic store-assigned order for committed audit writes. */
  writeSequence?: number;
  batchId: string;
  action: ReleaseAuditAction;
  objectiveId: string;
  actorId: string;
  at: string;
  itemCount: number;
  approvedCount: number;
  note: string | null;
}

export interface ContentRelease {
  id: string;
  /** Monotonic store-assigned order for committed release writes. */
  writeSequence?: number;
  objectiveId: string | null;
  itemIds: readonly string[];
  itemContentHashes: Readonly<Record<string, string>>;
  releasedBy: string;
  at: string;
  batchId: string;
  active: boolean;
}

export interface GeneratedItem {
  id: string;
  objectiveId: string;
  generatorVersion: string;
  seedParams: Readonly<Record<string, string | number | boolean | null>>;
  flagged: boolean;
  servedCount: number;
}

export type QuestionReportReason =
  | 'wrong_answer'
  | 'unclear_question'
  | 'typo_or_broken'
  | 'not_the_topic'
  | 'unsafe_or_unkind';

export type QuestionReportStatus = 'open' | 'closed';

// A student report about a served question. It carries no learner id: the id is
// a per-day hash so the reviewer queue cannot identify a child.
export interface QuestionReport {
  id: string;
  itemId: string;
  objectiveId: string | null;
  reason: QuestionReportReason;
  status: QuestionReportStatus;
  at: string;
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
  upsertReviewForPass(review: ItemReview): Promise<ItemReview>;
  commitReviewBatch(
    reviews: readonly ItemReview[],
    events: readonly ReviewEvent[],
    updatedItems: readonly ContentItem[],
  ): Promise<void>;
  listReviewEvents(objectiveId?: string): Promise<ReviewEvent[]>;
  appendReviewEvent(event: ReviewEvent): Promise<void>;
  listReleases(objectiveId?: string): Promise<ContentRelease[]>;
  putRelease(release: ContentRelease): Promise<void>;
  listReleaseAudits(objectiveId?: string): Promise<ContentReleaseAudit[]>;
  appendReleaseAudit(audit: ContentReleaseAudit): Promise<void>;
  commitReleaseBatch(
    releases: readonly ContentRelease[],
    audits: readonly ContentReleaseAudit[],
    updatedItems: readonly ContentItem[],
  ): Promise<void>;
  commitWithdrawalBatch(
    releaseIds: readonly string[],
    audits: readonly ContentReleaseAudit[],
    updatedItems: readonly ContentItem[],
    events: readonly ReviewEvent[],
  ): Promise<void>;
  getGeneratedItem(id: string): Promise<GeneratedItem | null>;
  listGeneratedItems(objectiveId?: string): Promise<GeneratedItem[]>;
  putGeneratedItem(item: GeneratedItem): Promise<void>;

  putQuestionReportIfAbsent(report: QuestionReport): Promise<boolean>;
  getQuestionReport(id: string): Promise<QuestionReport | null>;
  listQuestionReports(): Promise<QuestionReport[]>;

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
