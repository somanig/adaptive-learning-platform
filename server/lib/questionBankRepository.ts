import type { Firestore, Query, WriteBatch } from 'firebase-admin/firestore';
import type { CohortKey, ContentLifecycleStatus, GradeLevel, Pathway } from '../../src/types/domain';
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
} from '../../src/types/questionBank';
import { isQuestionEligibleForStudentDelivery } from '../../src/lib/questionBankPolicy';
import { evaluateDeterministicAnswer } from '../../src/lib/mathEvaluator';
import { loadServerEnv, type ServerEnvConfig } from './env';
import { getAdminFirestore } from './firebaseAdmin';
import {
  evaluateServerStaticQuestionAnswer,
  getServerStaticFallbackCorpus,
} from './questionBankStaticFallback';
import { toPublicQuestion } from './questionBankValidator';

export const QUESTION_BANK_COLLECTIONS = {
  public: 'questionBankPublic',
  confidential: 'questionBankConfidential',
  versions: 'questionBankVersions',
  validation: 'questionBankValidation',
  workedExamples: 'questionBankWorkedExamples',
  migrations: 'questionBankMigrations',
  jobs: 'questionBankJobs',
  usageLedger: 'questionBankUsageLedger',
  embeddings: 'questionBankEmbeddings',
} as const;

export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 50;
const MAX_FIRESTORE_BATCH_OPS = 400;

/**
 * Firestore rejects undefined values, including nested optional fields.
 * Omit undefined object properties while preserving Firestore value objects
 * (Timestamp, GeoPoint, DocumentReference, FieldValue, Date, etc.).
 */
function stripUndefinedFirestoreFields<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) =>
      item === undefined ? null : stripUndefinedFirestoreFields(item),
    ) as T;
  }

  if (value && typeof value === 'object') {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return value;

    const cleaned: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (nested !== undefined) {
        cleaned[key] = stripUndefinedFirestoreFields(nested);
      }
    }
    return cleaned as T;
  }

  return value;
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

export interface QuestionBankBackingStore {
  readonly sourceKind: 'firestore' | 'injected_store';
  queryPublic(
    filter: NormalizedQuestionBankQuery,
    allowUnpublished: boolean,
  ): Promise<PaginatedQuestionBankResult<PublicQuestionRecord>>;
  getPublicById(questionId: string, allowUnpublished: boolean): Promise<PublicQuestionRecord | null>;
  getConfidentialById(questionId: string): Promise<ConfidentialQuestionRecord | null>;
  listVersionsByQuestionId(questionId: string, limit?: number): Promise<QuestionVersionRecord[]>;
  getValidationById(questionId: string): Promise<QuestionValidationResult | null>;
  queryValidationRecords(options: {
    onlyInvalid?: boolean;
    onlyWarnings?: boolean;
    limit?: number;
    cursor?: string | null;
  }): Promise<PaginatedQuestionBankResult<QuestionValidationResult>>;
  queryWorkedExamples(filter: {
    cohort?: CohortKey;
    objectiveId?: string;
    includeUnpublished?: boolean;
    limit?: number;
    cursor?: string | null;
  }): Promise<PaginatedQuestionBankResult<WorkedExampleCatalogRecord>>;
  getMigrationReportById(runId: string): Promise<QuestionBankMigrationReport | null>;
  listLatestMigrationReports(limit?: number): Promise<QuestionBankMigrationReport[]>;
  upsertBundlesIdempotent(params: {
    bundles: CanonicalQuestionBundle[];
    workedExamples: WorkedExampleCatalogRecord[];
    report: QuestionBankMigrationReport;
  }): Promise<UpsertBatchSummary>;
}

export function normalizeQuestionBankQuery(
  raw: QuestionBankQueryFilter = {},
  allowUnpublished = false,
): NormalizedQuestionBankQuery {
  const requestedLimit = Number.isFinite(raw.limit) ? Number(raw.limit) : DEFAULT_PAGE_LIMIT;
  const limit = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(requestedLimit)));
  const includeUnpublished = allowUnpublished ? Boolean(raw.includeUnpublished) : false;

  // Non-privileged callers are always restricted to published + active items.
  const publicationStatus: PublicationStatus | undefined = allowUnpublished
    ? raw.publicationStatus ?? (includeUnpublished ? undefined : 'published')
    : 'published';

  return {
    cohort: raw.cohort,
    level: raw.level,
    pathway: raw.pathway,
    subject: raw.subject,
    officialTopicId: raw.officialTopicId?.trim() || undefined,
    topic: raw.topic?.trim() || undefined,
    objectiveId: raw.objectiveId?.trim() || undefined,
    purpose: raw.purpose,
    format: raw.format,
    difficultyBand: raw.difficultyBand,
    publicationStatus,
    approvalStatus: raw.approvalStatus,
    includeUnpublished,
    limit,
    cursor: raw.cursor?.trim() || null,
  };
}

function matchesPublicFilter(
  rec: PublicQuestionRecord,
  filter: NormalizedQuestionBankQuery,
  allowUnpublished: boolean,
): boolean {
  if (!allowUnpublished || !filter.includeUnpublished) {
    if (filter.publicationStatus && rec.publicationStatus !== filter.publicationStatus) {
      return false;
    }
    if (!filter.publicationStatus && (rec.publicationStatus !== 'published' || !rec.isActive)) {
      return false;
    }
  } else if (filter.publicationStatus && rec.publicationStatus !== filter.publicationStatus) {
    return false;
  }

  if (!allowUnpublished && !isQuestionEligibleForStudentDelivery(rec)) {
    return false;
  }

  if (filter.cohort && rec.cohort !== filter.cohort) return false;
  if (filter.level && rec.level !== filter.level) return false;
  if (filter.pathway && rec.pathway !== filter.pathway) return false;
  if (filter.subject && rec.subject !== filter.subject) return false;
  if (filter.officialTopicId && rec.officialTopicId !== filter.officialTopicId) return false;
  if (filter.topic && rec.topic !== filter.topic) return false;
  if (filter.objectiveId && rec.objectiveId !== filter.objectiveId) return false;
  if (filter.purpose && rec.purpose !== filter.purpose) return false;
  if (filter.format && rec.format !== filter.format) return false;
  if (filter.difficultyBand && rec.difficultyBand !== filter.difficultyBand) return false;
  if (filter.approvalStatus && rec.approvalStatus !== filter.approvalStatus) return false;

  return true;
}

function isPublicRecordEqualExceptTimestamps(
  existing: PublicQuestionRecord,
  next: PublicQuestionRecord,
): boolean {
  const { createdAt: _ec, updatedAt: _eu, ...existingRest } = existing;
  const { createdAt: _nc, updatedAt: _nu, ...nextRest } = next;
  return JSON.stringify(existingRest) === JSON.stringify(nextRest);
}

function isConfidentialRecordEqualExceptTimestamps(
  existing: ConfidentialQuestionRecord,
  next: ConfidentialQuestionRecord,
): boolean {
  const { createdAt: _ec, updatedAt: _eu, ...existingRest } = existing;
  const { createdAt: _nc, updatedAt: _nu, ...nextRest } = next;
  return JSON.stringify(existingRest) === JSON.stringify(nextRest);
}

function isValidationRecordEqualExceptTimestamp(
  existing: QuestionValidationResult,
  next: QuestionValidationResult,
): boolean {
  const { checkedAt: _ec, ...existingRest } = existing;
  const { checkedAt: _nc, ...nextRest } = next;
  return JSON.stringify(existingRest) === JSON.stringify(nextRest);
}

function isWorkedExampleEqualExceptTimestamps(
  existing: WorkedExampleCatalogRecord,
  next: WorkedExampleCatalogRecord,
): boolean {
  const { createdAt: _ec, updatedAt: _eu, ...existingRest } = existing;
  const { createdAt: _nc, updatedAt: _nu, ...nextRest } = next;
  return JSON.stringify(existingRest) === JSON.stringify(nextRest);
}

export class InMemoryQuestionBankStore implements QuestionBankBackingStore {
  public readonly sourceKind: 'injected_store' = 'injected_store';
  private readonly publicMap = new Map<string, PublicQuestionRecord>();
  private readonly confidentialMap = new Map<string, ConfidentialQuestionRecord>();
  private readonly versionsMap = new Map<string, QuestionVersionRecord>();
  private readonly validationMap = new Map<string, QuestionValidationResult>();
  private readonly workedExamplesMap = new Map<string, WorkedExampleCatalogRecord>();
  private readonly migrationsMap = new Map<string, QuestionBankMigrationReport>();

  public async queryPublic(
    filter: NormalizedQuestionBankQuery,
    allowUnpublished: boolean,
  ): Promise<PaginatedQuestionBankResult<PublicQuestionRecord>> {
    const sorted = Array.from(this.publicMap.values())
      .filter((rec) => matchesPublicFilter(rec, filter, allowUnpublished))
      .sort((a, b) => a.questionId.localeCompare(b.questionId));

    const startIdx = filter.cursor
      ? sorted.findIndex((item) => item.questionId > filter.cursor!)
      : 0;
    const effectiveStart = startIdx === -1 ? sorted.length : startIdx;
    const page = sorted.slice(effectiveStart, effectiveStart + filter.limit).map(toPublicQuestion);
    const hasMore = effectiveStart + page.length < sorted.length;
    const nextCursor = hasMore && page.length > 0 ? page[page.length - 1].questionId : null;

    return {
      items: page,
      totalMatched: sorted.length,
      pageSize: filter.limit,
      nextCursor,
      hasMore,
      source: 'injected_store',
    };
  }

  public async getPublicById(
    questionId: string,
    allowUnpublished: boolean,
  ): Promise<PublicQuestionRecord | null> {
    const rec = this.publicMap.get(questionId);
    if (!rec) return null;
    if (!allowUnpublished && !isQuestionEligibleForStudentDelivery(rec)) {
      return null;
    }
    return toPublicQuestion(rec);
  }

  public async getConfidentialById(questionId: string): Promise<ConfidentialQuestionRecord | null> {
    const rec = this.confidentialMap.get(questionId);
    return rec ? structuredClone(rec) : null;
  }

  public async listVersionsByQuestionId(
    questionId: string,
    limit = 20,
  ): Promise<QuestionVersionRecord[]> {
    const bounded = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(limit)));
    return Array.from(this.versionsMap.values())
      .filter((v) => v.questionId === questionId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, bounded)
      .map((v) => structuredClone(v));
  }

  public async getValidationById(questionId: string): Promise<QuestionValidationResult | null> {
    const rec = this.validationMap.get(questionId);
    return rec ? structuredClone(rec) : null;
  }

  public async queryValidationRecords(options: {
    onlyInvalid?: boolean;
    onlyWarnings?: boolean;
    limit?: number;
    cursor?: string | null;
  }): Promise<PaginatedQuestionBankResult<QuestionValidationResult>> {
    const pageSize = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(options.limit ?? DEFAULT_PAGE_LIMIT)));
    const sorted = Array.from(this.validationMap.values())
      .filter((rec) => {
        if (options.onlyInvalid && rec.isValid) return false;
        if (options.onlyWarnings && !rec.hasWarnings) return false;
        return true;
      })
      .sort((a, b) => a.questionId.localeCompare(b.questionId));

    const startIdx = options.cursor
      ? sorted.findIndex((item) => item.questionId > options.cursor!)
      : 0;
    const effectiveStart = startIdx === -1 ? sorted.length : startIdx;
    const page = sorted.slice(effectiveStart, effectiveStart + pageSize).map((v) => structuredClone(v));
    const hasMore = effectiveStart + page.length < sorted.length;
    const nextCursor = hasMore && page.length > 0 ? page[page.length - 1].questionId : null;

    return {
      items: page,
      totalMatched: sorted.length,
      pageSize,
      nextCursor,
      hasMore,
      source: 'injected_store',
    };
  }

  public async queryWorkedExamples(filter: {
    cohort?: CohortKey;
    objectiveId?: string;
    includeUnpublished?: boolean;
    limit?: number;
    cursor?: string | null;
  }): Promise<PaginatedQuestionBankResult<WorkedExampleCatalogRecord>> {
    const pageSize = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(filter.limit ?? DEFAULT_PAGE_LIMIT)));
    const sorted = Array.from(this.workedExamplesMap.values())
      .filter((we) => {
        if (!filter.includeUnpublished && we.publicationStatus !== 'published') return false;
        if (filter.cohort && we.cohort !== filter.cohort) return false;
        if (filter.objectiveId && we.objectiveId !== filter.objectiveId) return false;
        return true;
      })
      .sort((a, b) => a.workedExampleId.localeCompare(b.workedExampleId));

    const startIdx = filter.cursor
      ? sorted.findIndex((item) => item.workedExampleId > filter.cursor!)
      : 0;
    const effectiveStart = startIdx === -1 ? sorted.length : startIdx;
    const page = sorted.slice(effectiveStart, effectiveStart + pageSize).map((v) => structuredClone(v));
    const hasMore = effectiveStart + page.length < sorted.length;
    const nextCursor = hasMore && page.length > 0 ? page[page.length - 1].workedExampleId : null;

    return {
      items: page,
      totalMatched: sorted.length,
      pageSize,
      nextCursor,
      hasMore,
      source: 'injected_store',
    };
  }

  public async getMigrationReportById(runId: string): Promise<QuestionBankMigrationReport | null> {
    const found = this.migrationsMap.get(runId);
    return found ? structuredClone(found) : null;
  }

  public async listLatestMigrationReports(limit = 10): Promise<QuestionBankMigrationReport[]> {
    const bounded = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(limit)));
    return Array.from(this.migrationsMap.values())
      .sort((a, b) => b.executedAt.localeCompare(a.executedAt))
      .slice(0, bounded)
      .map((r) => structuredClone(r));
  }

  public async upsertBundlesIdempotent(params: {
    bundles: CanonicalQuestionBundle[];
    workedExamples: WorkedExampleCatalogRecord[];
    report: QuestionBankMigrationReport;
  }): Promise<UpsertBatchSummary> {
    let createdCount = 0;
    let updatedCount = 0;
    let unchangedSkippedCount = 0;
    let workedExamplesWrittenCount = 0;

    for (const bundle of params.bundles) {
      const qId = bundle.publicRecord.questionId;
      const existingPub = this.publicMap.get(qId);
      const existingConf = this.confidentialMap.get(qId);
      const existingVal = this.validationMap.get(qId);

      if (!existingPub || !existingConf) {
        this.publicMap.set(qId, toPublicQuestion(bundle.publicRecord));
        this.confidentialMap.set(qId, structuredClone(bundle.confidentialRecord));
        this.validationMap.set(qId, structuredClone(bundle.validationRecord));
        this.versionsMap.set(bundle.versionRecord.versionDocId, structuredClone(bundle.versionRecord));
        createdCount += 1;
      } else if (
        isPublicRecordEqualExceptTimestamps(existingPub, bundle.publicRecord) &&
        isConfidentialRecordEqualExceptTimestamps(existingConf, bundle.confidentialRecord) &&
        (!existingVal || isValidationRecordEqualExceptTimestamp(existingVal, bundle.validationRecord))
      ) {
        unchangedSkippedCount += 1;
      } else {
        const preservedCreatedAt = existingPub.createdAt;
        const nextPublic = toPublicQuestion({
          ...bundle.publicRecord,
          createdAt: preservedCreatedAt,
        });
        const nextConf: ConfidentialQuestionRecord = {
          ...structuredClone(bundle.confidentialRecord),
          createdAt: existingConf.createdAt,
        };
        const hashPrefix = nextConf.duplicateMetadata.contentHash.slice(0, 8);
        const versionDocId = `${bundle.versionRecord.versionDocId}__${hashPrefix}`;
        const nextVersion: QuestionVersionRecord = {
          ...structuredClone(bundle.versionRecord),
          versionDocId,
          publicSnapshot: nextPublic,
          confidentialSnapshot: nextConf,
        };
        this.publicMap.set(qId, stripUndefinedFirestoreFields(nextPublic));
        this.confidentialMap.set(qId, stripUndefinedFirestoreFields(nextConf));
        this.validationMap.set(qId, structuredClone(bundle.validationRecord));
        this.versionsMap.set(versionDocId, nextVersion);
        updatedCount += 1;
      }
    }

    for (const we of params.workedExamples) {
      const existingWe = this.workedExamplesMap.get(we.workedExampleId);
      if (!existingWe) {
        this.workedExamplesMap.set(we.workedExampleId, structuredClone(we));
        workedExamplesWrittenCount += 1;
      } else if (!isWorkedExampleEqualExceptTimestamps(existingWe, we)) {
        this.workedExamplesMap.set(we.workedExampleId, {
          ...structuredClone(we),
          createdAt: existingWe.createdAt,
        });
        workedExamplesWrittenCount += 1;
      }
    }

    const finalizedReport: QuestionBankMigrationReport = {
      ...structuredClone(params.report),
      counts: {
        ...params.report.counts,
        createdCount,
        updatedCount,
        unchangedSkippedCount,
      },
    };
    this.migrationsMap.set(finalizedReport.runId, finalizedReport);

    return {
      createdCount,
      updatedCount,
      unchangedSkippedCount,
      workedExamplesWrittenCount,
    };
  }

  public snapshotCounts(): {
    publicCount: number;
    confidentialCount: number;
    versionCount: number;
    validationCount: number;
    workedExamplesCount: number;
    migrationsCount: number;
  } {
    return {
      publicCount: this.publicMap.size,
      confidentialCount: this.confidentialMap.size,
      versionCount: this.versionsMap.size,
      validationCount: this.validationMap.size,
      workedExamplesCount: this.workedExamplesMap.size,
      migrationsCount: this.migrationsMap.size,
    };
  }
}

export class FirestoreQuestionBankStore implements QuestionBankBackingStore {
  public readonly sourceKind: 'firestore' = 'firestore';

  constructor(private readonly db: Firestore) {}

  private buildIndexedPublicQuery(
    filter: NormalizedQuestionBankQuery,
    allowUnpublished: boolean,
  ): Query {
    let q: Query = this.db.collection(QUESTION_BANK_COLLECTIONS.public);
    const enforcePubStatus =
      !allowUnpublished || !filter.includeUnpublished || Boolean(filter.publicationStatus);
    const effectiveStatus: PublicationStatus = allowUnpublished
      ? filter.publicationStatus ?? 'published'
      : 'published';

    if (enforcePubStatus) {
      q = q.where('publicationStatus', '==', effectiveStatus);
      // Pair publicationStatus with the most selective composite-indexed field from firestore.indexes.json.
      if (filter.objectiveId) {
        q = q.where('objectiveId', '==', filter.objectiveId);
      } else if (filter.officialTopicId) {
        q = q.where('officialTopicId', '==', filter.officialTopicId);
      } else if (filter.cohort) {
        q = q.where('cohort', '==', filter.cohort);
      } else if (filter.topic) {
        q = q.where('topic', '==', filter.topic);
      } else if (filter.purpose) {
        q = q.where('purpose', '==', filter.purpose);
      } else if (filter.format) {
        q = q.where('format', '==', filter.format);
      } else if (filter.difficultyBand) {
        q = q.where('difficultyBand', '==', filter.difficultyBand);
      } else if (!allowUnpublished || !filter.includeUnpublished) {
        q = q.where('isActive', '==', true);
      }
    } else if (filter.cohort && filter.officialTopicId && filter.purpose) {
      q = q
        .where('cohort', '==', filter.cohort)
        .where('officialTopicId', '==', filter.officialTopicId)
        .where('purpose', '==', filter.purpose);
    } else if (filter.cohort && filter.purpose && filter.format) {
      q = q
        .where('cohort', '==', filter.cohort)
        .where('purpose', '==', filter.purpose)
        .where('format', '==', filter.format);
    } else if (filter.cohort && filter.difficultyBand) {
      q = q.where('cohort', '==', filter.cohort).where('difficultyBand', '==', filter.difficultyBand);
    } else if (filter.objectiveId && filter.purpose) {
      q = q.where('objectiveId', '==', filter.objectiveId).where('purpose', '==', filter.purpose);
    }

    return q.orderBy('questionId', 'asc');
  }

  public async hasAnyPublicDocuments(): Promise<boolean> {
    const probe = await this.db.collection(QUESTION_BANK_COLLECTIONS.public).limit(1).get();
    return !probe.empty;
  }

  public async queryPublic(
    filter: NormalizedQuestionBankQuery,
    allowUnpublished: boolean,
  ): Promise<PaginatedQuestionBankResult<PublicQuestionRecord>> {
    const baseQuery = this.buildIndexedPublicQuery(filter, allowUnpublished);
    const collected: PublicQuestionRecord[] = [];
    let scanCursor = filter.cursor;
    let exhausted = false;
    const maxBoundedHops = 5;

    for (let hop = 0; hop < maxBoundedHops && collected.length < filter.limit + 1; hop += 1) {
      let pageQuery = baseQuery.limit(MAX_PAGE_LIMIT);
      if (scanCursor) {
        pageQuery = pageQuery.startAfter(scanCursor);
      }
      const snap = await pageQuery.get();
      if (snap.empty) {
        exhausted = true;
        break;
      }

      for (const docSnap of snap.docs) {
        const raw = docSnap.data() as PublicQuestionRecord;
        const safe = toPublicQuestion(raw);
        if (matchesPublicFilter(safe, filter, allowUnpublished)) {
          collected.push(safe);
          if (collected.length >= filter.limit + 1) break;
        }
      }

      const lastDoc = snap.docs[snap.docs.length - 1];
      scanCursor = lastDoc.get('questionId') as string;
      if (snap.docs.length < MAX_PAGE_LIMIT) {
        exhausted = true;
        break;
      }
    }

    const hasMore = !exhausted || collected.length > filter.limit;
    const items = collected.slice(0, filter.limit);
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].questionId : null;

    return {
      items,
      totalMatched: items.length,
      pageSize: filter.limit,
      nextCursor,
      hasMore,
      source: 'firestore',
    };
  }

  public async getPublicById(
    questionId: string,
    allowUnpublished: boolean,
  ): Promise<PublicQuestionRecord | null> {
    const snap = await this.db.collection(QUESTION_BANK_COLLECTIONS.public).doc(questionId).get();
    if (!snap.exists) return null;
    const rec = snap.data() as PublicQuestionRecord;
    if (!allowUnpublished && !isQuestionEligibleForStudentDelivery(rec)) {
      return null;
    }
    return toPublicQuestion(rec);
  }

  public async getConfidentialById(questionId: string): Promise<ConfidentialQuestionRecord | null> {
    const snap = await this.db.collection(QUESTION_BANK_COLLECTIONS.confidential).doc(questionId).get();
    return snap.exists ? (snap.data() as ConfidentialQuestionRecord) : null;
  }

  public async listVersionsByQuestionId(
    questionId: string,
    limit = 20,
  ): Promise<QuestionVersionRecord[]> {
    const bounded = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(limit)));
    const snap = await this.db
      .collection(QUESTION_BANK_COLLECTIONS.versions)
      .where('questionId', '==', questionId)
      .limit(bounded)
      .get();
    return snap.docs
      .map((d) => d.data() as QuestionVersionRecord)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public async getValidationById(questionId: string): Promise<QuestionValidationResult | null> {
    const snap = await this.db.collection(QUESTION_BANK_COLLECTIONS.validation).doc(questionId).get();
    return snap.exists ? (snap.data() as QuestionValidationResult) : null;
  }

  public async queryValidationRecords(options: {
    onlyInvalid?: boolean;
    onlyWarnings?: boolean;
    limit?: number;
    cursor?: string | null;
  }): Promise<PaginatedQuestionBankResult<QuestionValidationResult>> {
    const pageSize = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(options.limit ?? DEFAULT_PAGE_LIMIT)));
    let q: Query = this.db.collection(QUESTION_BANK_COLLECTIONS.validation);
    if (options.onlyInvalid) {
      q = q.where('isValid', '==', false);
    } else if (options.onlyWarnings) {
      q = q.where('hasWarnings', '==', true);
    }
    q = q.orderBy('questionId', 'asc').limit(pageSize + 1);
    if (options.cursor) {
      q = q.startAfter(options.cursor);
    }
    const snap = await q.get();
    const docs = snap.docs.map((d) => d.data() as QuestionValidationResult);
    const hasMore = docs.length > pageSize;
    const items = docs.slice(0, pageSize);
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].questionId : null;

    return {
      items,
      totalMatched: items.length,
      pageSize,
      nextCursor,
      hasMore,
      source: 'firestore',
    };
  }

  public async queryWorkedExamples(filter: {
    cohort?: CohortKey;
    objectiveId?: string;
    includeUnpublished?: boolean;
    limit?: number;
    cursor?: string | null;
  }): Promise<PaginatedQuestionBankResult<WorkedExampleCatalogRecord>> {
    const pageSize = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(filter.limit ?? DEFAULT_PAGE_LIMIT)));
    let q: Query = this.db.collection(QUESTION_BANK_COLLECTIONS.workedExamples);
    if (!filter.includeUnpublished) {
      q = q.where('publicationStatus', '==', 'published');
    } else if (filter.cohort) {
      q = q.where('cohort', '==', filter.cohort);
    } else if (filter.objectiveId) {
      q = q.where('objectiveId', '==', filter.objectiveId);
    }
    q = q.orderBy('workedExampleId', 'asc').limit(MAX_PAGE_LIMIT);
    if (filter.cursor) {
      q = q.startAfter(filter.cursor);
    }
    const snap = await q.get();
    const matched = snap.docs
      .map((d) => d.data() as WorkedExampleCatalogRecord)
      .filter((we) => {
        if (!filter.includeUnpublished && we.publicationStatus !== 'published') return false;
        if (filter.cohort && we.cohort !== filter.cohort) return false;
        if (filter.objectiveId && we.objectiveId !== filter.objectiveId) return false;
        return true;
      });
    const hasMore = matched.length > pageSize || snap.docs.length === MAX_PAGE_LIMIT;
    const items = matched.slice(0, pageSize);
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].workedExampleId : null;

    return {
      items,
      totalMatched: items.length,
      pageSize,
      nextCursor,
      hasMore,
      source: 'firestore',
    };
  }

  public async getMigrationReportById(runId: string): Promise<QuestionBankMigrationReport | null> {
    const snap = await this.db.collection(QUESTION_BANK_COLLECTIONS.migrations).doc(runId).get();
    return snap.exists ? (snap.data() as QuestionBankMigrationReport) : null;
  }

  public async listLatestMigrationReports(limit = 10): Promise<QuestionBankMigrationReport[]> {
    const bounded = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(limit)));
    const snap = await this.db
      .collection(QUESTION_BANK_COLLECTIONS.migrations)
      .orderBy('executedAt', 'desc')
      .limit(bounded)
      .get();
    return snap.docs.map((d) => d.data() as QuestionBankMigrationReport);
  }

  public async upsertBundlesIdempotent(params: {
    bundles: CanonicalQuestionBundle[];
    workedExamples: WorkedExampleCatalogRecord[];
    report: QuestionBankMigrationReport;
  }): Promise<UpsertBatchSummary> {
    let createdCount = 0;
    let updatedCount = 0;
    let unchangedSkippedCount = 0;
    let workedExamplesWrittenCount = 0;

    let batch: WriteBatch = this.db.batch();
    let opCount = 0;
    const flushIfNeeded = async (incomingOps = 1): Promise<void> => {
      if (opCount + incomingOps > MAX_FIRESTORE_BATCH_OPS && opCount > 0) {
        await batch.commit();
        batch = this.db.batch();
        opCount = 0;
      }
    };

    // Prefetch existing docs in bounded chunks using Firestore getAll()
    const existingPublicMap = new Map<string, PublicQuestionRecord>();
    const existingConfMap = new Map<string, ConfidentialQuestionRecord>();
    const existingValMap = new Map<string, QuestionValidationResult>();
    const chunkSize = 100;

    for (let i = 0; i < params.bundles.length; i += chunkSize) {
      const slice = params.bundles.slice(i, i + chunkSize);
      const pubRefs = slice.map((b) =>
        this.db.collection(QUESTION_BANK_COLLECTIONS.public).doc(b.publicRecord.questionId),
      );
      const confRefs = slice.map((b) =>
        this.db.collection(QUESTION_BANK_COLLECTIONS.confidential).doc(b.publicRecord.questionId),
      );
      const valRefs = slice.map((b) =>
        this.db.collection(QUESTION_BANK_COLLECTIONS.validation).doc(b.publicRecord.questionId),
      );
      const [pubSnaps, confSnaps, valSnaps] = await Promise.all([
        this.db.getAll(...pubRefs),
        this.db.getAll(...confRefs),
        this.db.getAll(...valRefs),
      ]);
      pubSnaps.forEach((snap) => {
        if (snap.exists) existingPublicMap.set(snap.id, snap.data() as PublicQuestionRecord);
      });
      confSnaps.forEach((snap) => {
        if (snap.exists) existingConfMap.set(snap.id, snap.data() as ConfidentialQuestionRecord);
      });
      valSnaps.forEach((snap) => {
        if (snap.exists) existingValMap.set(snap.id, snap.data() as QuestionValidationResult);
      });
    }

    for (const bundle of params.bundles) {
      const qId = bundle.publicRecord.questionId;
      const existingPub = existingPublicMap.get(qId);
      const existingConf = existingConfMap.get(qId);
      const existingVal = existingValMap.get(qId);

      if (!existingPub || !existingConf) {
        await flushIfNeeded(4);
        batch.set(this.db.collection(QUESTION_BANK_COLLECTIONS.public).doc(qId), stripUndefinedFirestoreFields(bundle.publicRecord));
        batch.set(
          this.db.collection(QUESTION_BANK_COLLECTIONS.confidential).doc(qId),
          stripUndefinedFirestoreFields(bundle.confidentialRecord),
        );
        batch.set(
          this.db.collection(QUESTION_BANK_COLLECTIONS.validation).doc(qId),
          stripUndefinedFirestoreFields(bundle.validationRecord),
        );
        batch.set(
          this.db
            .collection(QUESTION_BANK_COLLECTIONS.versions)
            .doc(bundle.versionRecord.versionDocId),
          stripUndefinedFirestoreFields(bundle.versionRecord),
        );
        opCount += 4;
        createdCount += 1;
      } else if (
        isPublicRecordEqualExceptTimestamps(existingPub, bundle.publicRecord) &&
        isConfidentialRecordEqualExceptTimestamps(existingConf, bundle.confidentialRecord) &&
        (!existingVal || isValidationRecordEqualExceptTimestamp(existingVal, bundle.validationRecord))
      ) {
        unchangedSkippedCount += 1;
      } else {
        await flushIfNeeded(4);
        const nextPublic = toPublicQuestion({
          ...bundle.publicRecord,
          createdAt: existingPub.createdAt,
        });
        const nextConf: ConfidentialQuestionRecord = {
          ...bundle.confidentialRecord,
          createdAt: existingConf.createdAt,
        };
        const hashPrefix = nextConf.duplicateMetadata.contentHash.slice(0, 8);
        const versionDocId = `${bundle.versionRecord.versionDocId}__${hashPrefix}`;
        const nextVersion: QuestionVersionRecord = {
          ...bundle.versionRecord,
          versionDocId,
          publicSnapshot: nextPublic,
          confidentialSnapshot: nextConf,
        };
        batch.set(this.db.collection(QUESTION_BANK_COLLECTIONS.public).doc(qId), stripUndefinedFirestoreFields(nextPublic));
        batch.set(this.db.collection(QUESTION_BANK_COLLECTIONS.confidential).doc(qId), stripUndefinedFirestoreFields(nextConf));
        batch.set(
          this.db.collection(QUESTION_BANK_COLLECTIONS.validation).doc(qId),
          stripUndefinedFirestoreFields(bundle.validationRecord),
        );
        batch.set(this.db.collection(QUESTION_BANK_COLLECTIONS.versions).doc(versionDocId), stripUndefinedFirestoreFields(nextVersion));
        opCount += 4;
        updatedCount += 1;
      }
    }

    // Worked examples idempotent prefetch & upsert
    const existingWeMap = new Map<string, WorkedExampleCatalogRecord>();
    for (let i = 0; i < params.workedExamples.length; i += chunkSize) {
      const slice = params.workedExamples.slice(i, i + chunkSize);
      const refs = slice.map((we) =>
        this.db.collection(QUESTION_BANK_COLLECTIONS.workedExamples).doc(we.workedExampleId),
      );
      const snaps = await this.db.getAll(...refs);
      snaps.forEach((snap) => {
        if (snap.exists) existingWeMap.set(snap.id, snap.data() as WorkedExampleCatalogRecord);
      });
    }

    for (const we of params.workedExamples) {
      const existingWe = existingWeMap.get(we.workedExampleId);
      if (!existingWe) {
        await flushIfNeeded(1);
        batch.set(
          this.db.collection(QUESTION_BANK_COLLECTIONS.workedExamples).doc(we.workedExampleId),
          stripUndefinedFirestoreFields(we),
        );
        opCount += 1;
        workedExamplesWrittenCount += 1;
      } else if (!isWorkedExampleEqualExceptTimestamps(existingWe, we)) {
        await flushIfNeeded(1);
        batch.set(
          this.db.collection(QUESTION_BANK_COLLECTIONS.workedExamples).doc(we.workedExampleId),
          stripUndefinedFirestoreFields({ ...we, createdAt: existingWe.createdAt }),
        );
        opCount += 1;
        workedExamplesWrittenCount += 1;
      }
    }

    await flushIfNeeded(1);
    const finalizedReport: QuestionBankMigrationReport = {
      ...params.report,
      counts: {
        ...params.report.counts,
        createdCount,
        updatedCount,
        unchangedSkippedCount,
      },
    };
    batch.set(
      this.db.collection(QUESTION_BANK_COLLECTIONS.migrations).doc(finalizedReport.runId),
      stripUndefinedFirestoreFields(finalizedReport),
    );
    opCount += 1;

    if (opCount > 0) {
      await batch.commit();
    }

    return {
      createdCount,
      updatedCount,
      unchangedSkippedCount,
      workedExamplesWrittenCount,
    };
  }
}

function getStaticFallbackCorpus() {
  return getServerStaticFallbackCorpus();
}

export class QuestionBankRepository {
  constructor(
    private readonly options: {
      env?: ServerEnvConfig;
      store?: QuestionBankBackingStore;
    } = {},
  ) {}

  private resolveStore(): QuestionBankBackingStore | null {
    if (this.options.store) return this.options.store;
    const db = getAdminFirestore(this.options.env ?? loadServerEnv());
    return db ? new FirestoreQuestionBankStore(db) : null;
  }

  public async queryPublicQuestions(
    rawFilter: QuestionBankQueryFilter = {},
    allowUnpublished = false,
  ): Promise<PaginatedQuestionBankResult<PublicQuestionRecord>> {
    const filter = normalizeQuestionBankQuery(rawFilter, allowUnpublished);
    const store = this.resolveStore();

    if (store) {
      const res = await store.queryPublic(filter, allowUnpublished);
      if (res.items.length > 0 || store.sourceKind === 'injected_store') {
        return res;
      }
      if (store instanceof FirestoreQuestionBankStore) {
        // A partially populated Firestore collection must not hide unrelated
        // validated static cohorts. Suppress fallback only when Firestore has
        // a matching record for this exact query, including unpublished records.
        const matchingAnyStatus = await store.queryPublic({ ...filter, includeUnpublished: true }, true);
        if (matchingAnyStatus.items.length > 0) {
          return res;
        }
        return this.queryStaticFallback(filter, allowUnpublished, 'firestore_question_bank_no_matching_documents');
      }
      return res;
    }

    return this.queryStaticFallback(filter, allowUnpublished, 'firebase_admin_not_configured');
  }

  public async getPublicQuestionById(
    questionId: string,
    allowUnpublished = false,
  ): Promise<{ item: PublicQuestionRecord | null; source: 'firestore' | 'static_fallback' | 'injected_store' }> {
    const store = this.resolveStore();
    if (store) {
      const found = await store.getPublicById(questionId, allowUnpublished);
      if (found || store.sourceKind === 'injected_store') {
        return { item: found, source: store.sourceKind };
      }
      // A Firestore record that exists but is deliberately unpublished must suppress
      // the static copy; a genuinely absent record may safely use the validated static bank.
      const unpublishedOrInactive = await store.getPublicById(questionId, true);
      if (unpublishedOrInactive) {
        return { item: null, source: store.sourceKind };
      }
    }

    const staticRec = getStaticFallbackCorpus().publicRecords.find((q) => q.questionId === questionId) ?? null;
    if (!staticRec) return { item: null, source: 'static_fallback' };
    if (!allowUnpublished && !isQuestionEligibleForStudentDelivery(staticRec)) {
      return { item: null, source: 'static_fallback' };
    }
    return { item: toPublicQuestion(staticRec), source: 'static_fallback' };
  }

  public async evaluateQuestionSubmission(params: {
    questionId: string;
    rawInput: string;
    isSkipped: boolean;
    misconceptionCodesToRecheck?: string[];
    allowUnpublished?: boolean;
  }): Promise<{
    found: boolean;
    outcome: 'correct' | 'incorrect' | 'skipped' | 'invalid_format' | 'partial';
    score: number;
    normalizedValue: string;
    feedback: string;
    misconceptionCode: string;
    /** Indexes into caller-supplied candidate codes that this task explicitly re-checks. */
    resolvedMisconceptionIndexes: number[];
    tutorNote: string;
    workingSummary: string;
    keyTakeaway: string;
    correctOptionId: string | null;
    evaluatorVersion: string;
    source: 'firestore' | 'injected_store' | 'static_fallback';
  } | null> {
    const allowUnpublished = Boolean(params.allowUnpublished);
    const pubLookup = await this.getPublicQuestionById(params.questionId, allowUnpublished);
    if (!pubLookup.item) {
      return null;
    }

    const store = this.resolveStore();
    if (store && (pubLookup.source === 'firestore' || pubLookup.source === 'injected_store')) {
      const confidential = await store.getConfidentialById(params.questionId);
      if (!confidential) {
        return null;
      }
      const evalRes = evaluateDeterministicAnswer(
        params.rawInput,
        confidential.evaluator,
        params.isSkipped,
      );
      const matchedOption = confidential.optionsConfidential.find(
        (o) => o.label === params.rawInput || o.id === params.rawInput,
      );
      const correctOption = confidential.optionsConfidential.find((o) => o.isCorrect);
      return {
        found: true,
        outcome: evalRes.outcome,
        score: evalRes.score,
        normalizedValue: evalRes.normalizedValue,
        feedback: evalRes.feedback,
        misconceptionCode:
          evalRes.outcome === 'correct' ? '' : matchedOption?.misconceptionCode ?? '',
        // Return only indexes into the caller's existing hypotheses, never the
        // confidential task mapping itself. This avoids disclosing internal codes.
        resolvedMisconceptionIndexes:
          evalRes.outcome === 'correct' &&
          !params.isSkipped &&
          ['independent_check', 'transfer', 'retention_check'].includes(pubLookup.item.purpose)
            ? (params.misconceptionCodesToRecheck ?? [])
                .slice(0, 8)
                .map((code, index) => code.length > 0 && confidential.misconceptionIds.includes(code) ? index : -1)
                .filter((index) => index >= 0)
            : [],
        tutorNote: matchedOption?.simulatedTutorNote ?? confidential.explanation,
        workingSummary: confidential.workedSolution,
        keyTakeaway: confidential.keyTakeaway,
        correctOptionId: params.isSkipped ? null : correctOption?.id ?? null,
        evaluatorVersion: confidential.evaluator.evaluatorVersion,
        source: store.sourceKind,
      };
    }

    const fallbackEval = evaluateServerStaticQuestionAnswer({
      questionId: params.questionId,
      rawInput: params.rawInput,
      isSkipped: params.isSkipped,
      allowUnpublished,
    });
    if (!fallbackEval || (!fallbackEval.eligibleForStudent && !allowUnpublished)) {
      return null;
    }
    return {
      found: true,
      outcome: fallbackEval.outcome,
      score: fallbackEval.score,
      normalizedValue: fallbackEval.normalizedValue,
      feedback: fallbackEval.feedback,
      misconceptionCode: fallbackEval.misconceptionCode,
      // Static fallback records do not carry a separately verified confidential mapping.
      resolvedMisconceptionIndexes: [],
      tutorNote: fallbackEval.tutorNote,
      workingSummary: fallbackEval.workingSummary,
      keyTakeaway: fallbackEval.keyTakeaway,
      correctOptionId: fallbackEval.correctOptionId,
      evaluatorVersion: fallbackEval.evaluatorVersion,
      source: 'static_fallback',
    };
  }

  public async getConfidentialQuestionDetail(questionId: string): Promise<{
    publicRecord: PublicQuestionRecord | null;
    confidentialRecord: ConfidentialQuestionRecord | null;
    validationRecord: QuestionValidationResult | null;
    versions: QuestionVersionRecord[];
    source: 'firestore' | 'injected_store' | 'unavailable';
  }> {
    const store = this.resolveStore();
    if (!store) {
      return {
        publicRecord: null,
        confidentialRecord: null,
        validationRecord: null,
        versions: [],
        source: 'unavailable',
      };
    }
    const [publicRecord, confidentialRecord, validationRecord, versions] = await Promise.all([
      store.getPublicById(questionId, true),
      store.getConfidentialById(questionId),
      store.getValidationById(questionId),
      store.listVersionsByQuestionId(questionId),
    ]);
    return {
      publicRecord,
      confidentialRecord,
      validationRecord,
      versions,
      source: store.sourceKind,
    };
  }

  public async queryValidationRecords(options: {
    onlyInvalid?: boolean;
    onlyWarnings?: boolean;
    limit?: number;
    cursor?: string | null;
  }): Promise<PaginatedQuestionBankResult<QuestionValidationResult> | null> {
    const store = this.resolveStore();
    if (!store) return null;
    return store.queryValidationRecords(options);
  }

  public async queryWorkedExamples(filter: {
    cohort?: CohortKey;
    objectiveId?: string;
    includeUnpublished?: boolean;
    limit?: number;
    cursor?: string | null;
  }, allowUnpublished = false): Promise<PaginatedQuestionBankResult<WorkedExampleCatalogRecord>> {
    const effectiveIncludeUnpublished = allowUnpublished ? Boolean(filter.includeUnpublished) : false;
    const store = this.resolveStore();
    if (store) {
      const res = await store.queryWorkedExamples({
        ...filter,
        includeUnpublished: effectiveIncludeUnpublished,
      });
      if (res.items.length > 0 || store.sourceKind === 'injected_store') {
        return res;
      }
      if (store instanceof FirestoreQuestionBankStore && (await store.hasAnyPublicDocuments())) {
        return res;
      }
    }

    const pageSize = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(filter.limit ?? DEFAULT_PAGE_LIMIT)));
    const matched = getStaticFallbackCorpus().workedExamples.filter((we) => {
      if (!effectiveIncludeUnpublished && we.publicationStatus !== 'published') return false;
      if (filter.cohort && we.cohort !== filter.cohort) return false;
      if (filter.objectiveId && we.objectiveId !== filter.objectiveId) return false;
      return true;
    });
    const startIdx = filter.cursor
      ? matched.findIndex((item) => item.workedExampleId > filter.cursor!)
      : 0;
    const effectiveStart = startIdx === -1 ? matched.length : startIdx;
    const items = matched.slice(effectiveStart, effectiveStart + pageSize);
    const hasMore = effectiveStart + items.length < matched.length;
    return {
      items,
      totalMatched: matched.length,
      pageSize,
      nextCursor: hasMore && items.length > 0 ? items[items.length - 1].workedExampleId : null,
      hasMore,
      source: 'static_fallback',
      fallbackReason: store ? 'firestore_question_bank_empty' : 'firebase_admin_not_configured',
    };
  }

  public async listLatestMigrationReports(limit = 10): Promise<QuestionBankMigrationReport[] | null> {
    const store = this.resolveStore();
    if (!store) return null;
    return store.listLatestMigrationReports(limit);
  }

  private queryStaticFallback(
    filter: NormalizedQuestionBankQuery,
    allowUnpublished: boolean,
    fallbackReason: string,
  ): PaginatedQuestionBankResult<PublicQuestionRecord> {
    const matched = getStaticFallbackCorpus().publicRecords.filter((rec) =>
      matchesPublicFilter(rec, filter, allowUnpublished),
    );
    const startIdx = filter.cursor
      ? matched.findIndex((item) => item.questionId > filter.cursor!)
      : 0;
    const effectiveStart = startIdx === -1 ? matched.length : startIdx;
    const items = matched.slice(effectiveStart, effectiveStart + filter.limit).map(toPublicQuestion);
    const hasMore = effectiveStart + items.length < matched.length;
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].questionId : null;

    return {
      items,
      totalMatched: matched.length,
      pageSize: filter.limit,
      nextCursor,
      hasMore,
      source: 'static_fallback',
      fallbackReason,
    };
  }
}
