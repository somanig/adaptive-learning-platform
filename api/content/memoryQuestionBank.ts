import type {
  NormalizedQuestionBankQuery,
  UpsertBatchSummary,
  ValidationRecordQueryOptions,
  WorkedExampleQueryFilter,
} from './ports';
import type {
  CanonicalQuestionBundle,
  ConfidentialQuestionRecord,
  PaginatedQuestionBankResult,
  PublicQuestionRecord,
  QuestionBankMigrationReport,
  QuestionValidationResult,
  QuestionVersionRecord,
  WorkedExampleCatalogRecord,
} from './types/questionBank';
import { isQuestionEligibleForStudentDelivery } from './lib/questionBankPolicy';
import { toPublicQuestion } from './lib/validator/publicQuestion';
import {
  DEFAULT_PAGE_LIMIT,
  MAX_PAGE_LIMIT,
  isConfidentialRecordEqualExceptTimestamps,
  isPublicRecordEqualExceptTimestamps,
  isValidationRecordEqualExceptTimestamp,
  isWorkedExampleEqualExceptTimestamps,
  matchesPublicFilter,
  stripUndefinedFields,
} from './lib/repositoryQuery';

export class InMemoryQuestionBankStore {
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

  public async queryValidationRecords(
    options: ValidationRecordQueryOptions,
  ): Promise<PaginatedQuestionBankResult<QuestionValidationResult>> {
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

  public async queryWorkedExamples(
    filter: WorkedExampleQueryFilter,
  ): Promise<PaginatedQuestionBankResult<WorkedExampleCatalogRecord>> {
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
        this.publicMap.set(qId, stripUndefinedFields(nextPublic));
        this.confidentialMap.set(qId, stripUndefinedFields(nextConf));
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
