import type {
  NormalizedQuestionBankQuery,
  UpsertBatchSummary,
  ValidationRecordQueryOptions,
  WorkedExampleQueryFilter,
} from '../../content/ports';
import type {
  CanonicalQuestionBundle,
  ConfidentialQuestionRecord,
  PaginatedQuestionBankResult,
  PublicQuestionRecord,
  QuestionBankMigrationReport,
  QuestionValidationResult,
  QuestionVersionRecord,
  WorkedExampleCatalogRecord,
} from '../../content/types/questionBank';
import { isQuestionEligibleForStudentDelivery } from '../../content/lib/questionBankPolicy';
import {
  DEFAULT_PAGE_LIMIT,
  MAX_PAGE_LIMIT,
  isConfidentialRecordEqualExceptTimestamps,
  isPublicRecordEqualExceptTimestamps,
  isValidationRecordEqualExceptTimestamp,
  isWorkedExampleEqualExceptTimestamps,
  matchesPublicFilter,
  stripUndefinedFields,
} from '../../content/lib/repositoryQuery';
import { toPublicQuestion } from '../../content/lib/validator/publicQuestion';
import type { SqlClient, SqlRow } from '../sqlClient';
import { readText } from './rows';

function parsePayload<T>(row: SqlRow, field = 'payload_json'): T {
  return JSON.parse(readText(row, field)) as T;
}

function readLimit(value: number | undefined): number {
  return Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(value ?? DEFAULT_PAGE_LIMIT)));
}

function slicePage<T>(
  sorted: readonly T[],
  getId: (item: T) => string,
  limit: number,
  cursor: string | null | undefined,
): { page: T[]; totalMatched: number; nextCursor: string | null; hasMore: boolean } {
  const totalMatched = sorted.length;
  const startIndex = cursor ? sorted.findIndex((item) => getId(item) > cursor) : 0;
  const effectiveStart = startIndex === -1 ? totalMatched : startIndex;
  const page = sorted.slice(effectiveStart, effectiveStart + limit);
  const hasMore = effectiveStart + page.length < totalMatched;
  const last = page[page.length - 1];
  const nextCursor = hasMore && last ? getId(last) : null;
  return { page, totalMatched, nextCursor, hasMore };
}

// Question bank half of the Turso ContentStore over the question_bank_* tables
// from api/content/migrations/0001_content.sql. Payloads are the JSON records
// written by the content module; filtering and equality use the module helpers.
export class TursoQuestionBankStore {
  public readonly sourceKind: 'injected_store' = 'injected_store';

  public constructor(protected readonly sql: SqlClient) {}

  public async queryPublic(
    filter: NormalizedQuestionBankQuery,
    allowUnpublished: boolean,
  ): Promise<PaginatedQuestionBankResult<PublicQuestionRecord>> {
    const result = await this.sql.query(
      'SELECT payload_json FROM question_bank_public ORDER BY question_id ASC',
    );
    const matched = result.rows
      .map((row) => parsePayload<PublicQuestionRecord>(row))
      .filter((record) => matchesPublicFilter(record, filter, allowUnpublished));
    const { page, totalMatched, nextCursor, hasMore } = slicePage(
      matched,
      (record) => record.questionId,
      filter.limit,
      filter.cursor,
    );
    return {
      items: page.map(toPublicQuestion),
      totalMatched,
      pageSize: filter.limit,
      nextCursor,
      hasMore,
      source: this.sourceKind,
    };
  }

  public async getPublicById(
    questionId: string,
    allowUnpublished: boolean,
  ): Promise<PublicQuestionRecord | null> {
    const result = await this.sql.query(
      'SELECT payload_json FROM question_bank_public WHERE question_id = ?',
      [questionId],
    );
    const row = result.rows[0];
    if (!row) return null;
    const record = parsePayload<PublicQuestionRecord>(row);
    if (!allowUnpublished && !isQuestionEligibleForStudentDelivery(record)) return null;
    return toPublicQuestion(record);
  }

  private async readStoredPublic(questionId: string): Promise<PublicQuestionRecord | null> {
    const result = await this.sql.query(
      'SELECT payload_json FROM question_bank_public WHERE question_id = ?',
      [questionId],
    );
    const row = result.rows[0];
    return row ? parsePayload<PublicQuestionRecord>(row) : null;
  }

  private async readStoredConfidential(questionId: string): Promise<ConfidentialQuestionRecord | null> {
    const result = await this.sql.query(
      'SELECT payload_json FROM question_bank_confidential WHERE question_id = ?',
      [questionId],
    );
    const row = result.rows[0];
    return row ? parsePayload<ConfidentialQuestionRecord>(row) : null;
  }

  public async getConfidentialById(questionId: string): Promise<ConfidentialQuestionRecord | null> {
    return this.readStoredConfidential(questionId);
  }

  public async listVersionsByQuestionId(questionId: string, limit = 20): Promise<QuestionVersionRecord[]> {
    const bounded = readLimit(limit);
    const result = await this.sql.query(
      'SELECT payload_json FROM question_bank_versions WHERE question_id = ?',
      [questionId],
    );
    return result.rows
      .map((row) => parsePayload<QuestionVersionRecord>(row))
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .slice(0, bounded);
  }

  public async getValidationById(questionId: string): Promise<QuestionValidationResult | null> {
    const result = await this.sql.query(
      'SELECT payload_json FROM question_bank_validation WHERE question_id = ?',
      [questionId],
    );
    const row = result.rows[0];
    return row ? parsePayload<QuestionValidationResult>(row) : null;
  }

  public async queryValidationRecords(
    options: ValidationRecordQueryOptions,
  ): Promise<PaginatedQuestionBankResult<QuestionValidationResult>> {
    const pageSize = readLimit(options.limit);
    const result = await this.sql.query(
      'SELECT payload_json FROM question_bank_validation ORDER BY question_id ASC',
    );
    const matched = result.rows
      .map((row) => parsePayload<QuestionValidationResult>(row))
      .filter((record) => {
        if (options.onlyInvalid && record.isValid) return false;
        if (options.onlyWarnings && !record.hasWarnings) return false;
        return true;
      });
    const { page, totalMatched, nextCursor, hasMore } = slicePage(
      matched,
      (record) => record.questionId,
      pageSize,
      options.cursor,
    );
    return {
      items: page,
      totalMatched,
      pageSize,
      nextCursor,
      hasMore,
      source: this.sourceKind,
    };
  }

  public async queryWorkedExamples(
    filter: WorkedExampleQueryFilter,
  ): Promise<PaginatedQuestionBankResult<WorkedExampleCatalogRecord>> {
    const pageSize = readLimit(filter.limit);
    const result = await this.sql.query(
      'SELECT payload_json FROM question_bank_worked_examples ORDER BY worked_example_id ASC',
    );
    const matched = result.rows
      .map((row) => parsePayload<WorkedExampleCatalogRecord>(row))
      .filter((record) => {
        if (!filter.includeUnpublished && record.publicationStatus !== 'published') return false;
        if (filter.cohort && record.cohort !== filter.cohort) return false;
        if (filter.objectiveId && record.objectiveId !== filter.objectiveId) return false;
        return true;
      });
    const { page, totalMatched, nextCursor, hasMore } = slicePage(
      matched,
      (record) => record.workedExampleId,
      pageSize,
      filter.cursor,
    );
    return {
      items: page,
      totalMatched,
      pageSize,
      nextCursor,
      hasMore,
      source: this.sourceKind,
    };
  }

  public async getMigrationReportById(runId: string): Promise<QuestionBankMigrationReport | null> {
    const result = await this.sql.query(
      'SELECT payload_json FROM question_bank_migrations WHERE run_id = ?',
      [runId],
    );
    const row = result.rows[0];
    return row ? parsePayload<QuestionBankMigrationReport>(row) : null;
  }

  public async listLatestMigrationReports(limit = 10): Promise<QuestionBankMigrationReport[]> {
    const bounded = readLimit(limit);
    const result = await this.sql.query('SELECT payload_json FROM question_bank_migrations');
    return result.rows
      .map((row) => parsePayload<QuestionBankMigrationReport>(row))
      .sort((left, right) => right.executedAt.localeCompare(left.executedAt))
      .slice(0, bounded);
  }

  private async putPublicRecord(record: PublicQuestionRecord): Promise<void> {
    await this.sql.execute(
      `INSERT INTO question_bank_public (question_id, payload_json) VALUES (?, ?)
       ON CONFLICT(question_id) DO UPDATE SET payload_json = excluded.payload_json`,
      [record.questionId, JSON.stringify(stripUndefinedFields(record))],
    );
  }

  private async putConfidentialRecord(record: ConfidentialQuestionRecord): Promise<void> {
    await this.sql.execute(
      `INSERT INTO question_bank_confidential (question_id, payload_json) VALUES (?, ?)
       ON CONFLICT(question_id) DO UPDATE SET payload_json = excluded.payload_json`,
      [record.questionId, JSON.stringify(stripUndefinedFields(record))],
    );
  }

  private async putValidationRecord(record: QuestionValidationResult): Promise<void> {
    await this.sql.execute(
      `INSERT INTO question_bank_validation (question_id, payload_json) VALUES (?, ?)
       ON CONFLICT(question_id) DO UPDATE SET payload_json = excluded.payload_json`,
      [record.questionId, JSON.stringify(record)],
    );
  }

  private async putVersionRecord(record: QuestionVersionRecord): Promise<void> {
    await this.sql.execute(
      `INSERT INTO question_bank_versions (version_doc_id, question_id, payload_json) VALUES (?, ?, ?)
       ON CONFLICT(version_doc_id) DO UPDATE SET question_id = excluded.question_id, payload_json = excluded.payload_json`,
      [record.versionDocId, record.questionId, JSON.stringify(record)],
    );
  }

  private async putWorkedExample(record: WorkedExampleCatalogRecord): Promise<void> {
    await this.sql.execute(
      `INSERT INTO question_bank_worked_examples (worked_example_id, objective_id, payload_json) VALUES (?, ?, ?)
       ON CONFLICT(worked_example_id) DO UPDATE SET objective_id = excluded.objective_id, payload_json = excluded.payload_json`,
      [record.workedExampleId, record.objectiveId, JSON.stringify(record)],
    );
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
      const questionId = bundle.publicRecord.questionId;
      const existingPublic = await this.readStoredPublic(questionId);
      const existingConfidential = await this.readStoredConfidential(questionId);
      const existingValidation = await this.getValidationById(questionId);

      if (!existingPublic || !existingConfidential) {
        await this.putPublicRecord(toPublicQuestion(bundle.publicRecord));
        await this.putConfidentialRecord(bundle.confidentialRecord);
        await this.putValidationRecord(bundle.validationRecord);
        await this.putVersionRecord(bundle.versionRecord);
        createdCount += 1;
      } else if (
        isPublicRecordEqualExceptTimestamps(existingPublic, bundle.publicRecord)
        && isConfidentialRecordEqualExceptTimestamps(existingConfidential, bundle.confidentialRecord)
        && (!existingValidation || isValidationRecordEqualExceptTimestamp(existingValidation, bundle.validationRecord))
      ) {
        unchangedSkippedCount += 1;
      } else {
        const nextPublic = toPublicQuestion({
          ...bundle.publicRecord,
          createdAt: existingPublic.createdAt,
        });
        const nextConfidential: ConfidentialQuestionRecord = {
          ...bundle.confidentialRecord,
          createdAt: existingConfidential.createdAt,
        };
        const hashPrefix = nextConfidential.duplicateMetadata.contentHash.slice(0, 8);
        const versionDocId = `${bundle.versionRecord.versionDocId}__${hashPrefix}`;
        const nextVersion: QuestionVersionRecord = {
          ...bundle.versionRecord,
          versionDocId,
          publicSnapshot: nextPublic,
          confidentialSnapshot: nextConfidential,
        };
        await this.putPublicRecord(nextPublic);
        await this.putConfidentialRecord(nextConfidential);
        await this.putValidationRecord(bundle.validationRecord);
        await this.putVersionRecord(nextVersion);
        updatedCount += 1;
      }
    }

    for (const workedExample of params.workedExamples) {
      const result = await this.sql.query(
        'SELECT payload_json FROM question_bank_worked_examples WHERE worked_example_id = ?',
        [workedExample.workedExampleId],
      );
      const row = result.rows[0];
      const existing = row ? parsePayload<WorkedExampleCatalogRecord>(row) : null;
      if (!existing) {
        await this.putWorkedExample(workedExample);
        workedExamplesWrittenCount += 1;
      } else if (!isWorkedExampleEqualExceptTimestamps(existing, workedExample)) {
        await this.putWorkedExample({ ...workedExample, createdAt: existing.createdAt });
        workedExamplesWrittenCount += 1;
      }
    }

    const finalizedReport: QuestionBankMigrationReport = {
      ...params.report,
      counts: {
        ...params.report.counts,
        createdCount,
        updatedCount,
        unchangedSkippedCount,
      },
    };
    await this.sql.execute(
      `INSERT INTO question_bank_migrations (run_id, executed_at, payload_json) VALUES (?, ?, ?)
       ON CONFLICT(run_id) DO UPDATE SET executed_at = excluded.executed_at, payload_json = excluded.payload_json`,
      [finalizedReport.runId, finalizedReport.executedAt, JSON.stringify(finalizedReport)],
    );

    return {
      createdCount,
      updatedCount,
      unchangedSkippedCount,
      workedExamplesWrittenCount,
    };
  }
}
