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
import { toPublicQuestion } from '../../content/lib/validator/publicQuestion';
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
import type { SqlClient, SqlRow } from '../sqlClient';
import { readText } from './rows';

function parsePayload<T>(row: SqlRow, field = 'payload_json'): T {
  const raw = readText(row, field);
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(`Stored JSON payload in ${field} is invalid.`);
  }
}

function pageResult<T>(
  sorted: readonly T[],
  cursor: string | null | undefined,
  idOf: (item: T) => string,
  limit: number,
): Omit<PaginatedQuestionBankResult<T>, 'source'> {
  const startIdx = cursor ? sorted.findIndex((item) => idOf(item) > cursor) : 0;
  const effectiveStart = startIdx === -1 ? sorted.length : startIdx;
  const items = sorted.slice(effectiveStart, effectiveStart + limit);
  const hasMore = effectiveStart + items.length < sorted.length;
  const last = items[items.length - 1];
  const nextCursor = hasMore && last ? idOf(last) : null;
  return { items, totalMatched: sorted.length, pageSize: limit, nextCursor, hasMore };
}

function cleanJson(value: unknown): string {
  return JSON.stringify(stripUndefinedFields(value));
}

// Turso implementation of the question-bank half of ContentStore over the
// question_bank_* tables in api/content/migrations/0001_content.sql.
// Records are stored as whole JSON payloads; filters run in TypeScript over
// the ordered rows so the adapter matches the in-memory store exactly.
export class TursoQuestionBankStore {
  public readonly sourceKind: 'injected_store' = 'injected_store';

  public constructor(protected readonly sql: SqlClient) {}

  public async queryPublic(
    filter: NormalizedQuestionBankQuery,
    allowUnpublished: boolean,
  ): Promise<PaginatedQuestionBankResult<PublicQuestionRecord>> {
    const result = await this.sql.query(
      'SELECT question_id, payload_json FROM question_bank_public ORDER BY question_id ASC',
    );
    const matched = result.rows
      .map((row) => parsePayload<PublicQuestionRecord>(row))
      .filter((record) => matchesPublicFilter(record, filter, allowUnpublished));
    const page = pageResult(matched, filter.cursor, (record) => record.questionId, filter.limit);
    return {
      ...page,
      items: page.items.map(toPublicQuestion),
      source: 'injected_store',
    };
  }

  public async getPublicById(
    questionId: string,
    allowUnpublished: boolean,
  ): Promise<PublicQuestionRecord | null> {
    const result = await this.sql.query(
      'SELECT question_id, payload_json FROM question_bank_public WHERE question_id = ?',
      [questionId],
    );
    const row = result.rows[0];
    if (!row) return null;
    const record = parsePayload<PublicQuestionRecord>(row);
    if (!allowUnpublished && !isQuestionEligibleForStudentDelivery(record)) return null;
    return toPublicQuestion(record);
  }

  public async getConfidentialById(questionId: string): Promise<ConfidentialQuestionRecord | null> {
    const result = await this.sql.query(
      'SELECT question_id, payload_json FROM question_bank_confidential WHERE question_id = ?',
      [questionId],
    );
    const row = result.rows[0];
    return row ? parsePayload<ConfidentialQuestionRecord>(row) : null;
  }

  public async listVersionsByQuestionId(
    questionId: string,
    limit = 20,
  ): Promise<QuestionVersionRecord[]> {
    const bounded = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(limit)));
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
      'SELECT question_id, payload_json FROM question_bank_validation WHERE question_id = ?',
      [questionId],
    );
    const row = result.rows[0];
    return row ? parsePayload<QuestionValidationResult>(row) : null;
  }

  public async queryValidationRecords(
    options: ValidationRecordQueryOptions,
  ): Promise<PaginatedQuestionBankResult<QuestionValidationResult>> {
    const pageSize = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(options.limit ?? DEFAULT_PAGE_LIMIT)));
    const result = await this.sql.query(
      'SELECT question_id, payload_json FROM question_bank_validation ORDER BY question_id ASC',
    );
    const matched = result.rows
      .map((row) => parsePayload<QuestionValidationResult>(row))
      .filter((record) => {
        if (options.onlyInvalid && record.isValid) return false;
        if (options.onlyWarnings && !record.hasWarnings) return false;
        return true;
      });
    const page = pageResult(matched, options.cursor, (record) => record.questionId, pageSize);
    return { ...page, source: 'injected_store' };
  }

  public async queryWorkedExamples(
    filter: WorkedExampleQueryFilter,
  ): Promise<PaginatedQuestionBankResult<WorkedExampleCatalogRecord>> {
    const pageSize = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(filter.limit ?? DEFAULT_PAGE_LIMIT)));
    const result = await this.sql.query(
      'SELECT worked_example_id, objective_id, payload_json FROM question_bank_worked_examples ORDER BY worked_example_id ASC',
    );
    const matched = result.rows
      .map((row) => parsePayload<WorkedExampleCatalogRecord>(row))
      .filter((record) => {
        if (!filter.includeUnpublished && record.publicationStatus !== 'published') return false;
        if (filter.cohort && record.cohort !== filter.cohort) return false;
        if (filter.objectiveId && record.objectiveId !== filter.objectiveId) return false;
        return true;
      });
    const page = pageResult(matched, filter.cursor, (record) => record.workedExampleId, pageSize);
    return { ...page, source: 'injected_store' };
  }

  public async getMigrationReportById(runId: string): Promise<QuestionBankMigrationReport | null> {
    const result = await this.sql.query(
      'SELECT run_id, executed_at, payload_json FROM question_bank_migrations WHERE run_id = ?',
      [runId],
    );
    const row = result.rows[0];
    return row ? parsePayload<QuestionBankMigrationReport>(row) : null;
  }

  public async listLatestMigrationReports(limit = 10): Promise<QuestionBankMigrationReport[]> {
    const bounded = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(limit)));
    const result = await this.sql.query(
      'SELECT run_id, executed_at, payload_json FROM question_bank_migrations ORDER BY executed_at DESC, run_id ASC',
    );
    return result.rows
      .map((row) => parsePayload<QuestionBankMigrationReport>(row))
      .sort((left, right) => right.executedAt.localeCompare(left.executedAt))
      .slice(0, bounded);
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
      const existingPub = await this.findPublicRecord(qId);
      const existingConf = await this.getConfidentialById(qId);
      const existingVal = await this.getValidationById(qId);

      if (!existingPub || !existingConf) {
        await this.putPublicRecord(qId, toPublicQuestion(bundle.publicRecord));
        await this.putConfidentialRecord(qId, bundle.confidentialRecord);
        await this.putValidationRecord(qId, bundle.validationRecord);
        await this.putVersionRecord(bundle.versionRecord);
        createdCount += 1;
      } else if (
        isPublicRecordEqualExceptTimestamps(existingPub, bundle.publicRecord) &&
        isConfidentialRecordEqualExceptTimestamps(existingConf, bundle.confidentialRecord) &&
        (!existingVal || isValidationRecordEqualExceptTimestamp(existingVal, bundle.validationRecord))
      ) {
        unchangedSkippedCount += 1;
      } else {
        const nextPublic = toPublicQuestion({
          ...bundle.publicRecord,
          createdAt: existingPub.createdAt,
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
        await this.putPublicRecord(qId, nextPublic);
        await this.putConfidentialRecord(qId, nextConf);
        await this.putValidationRecord(qId, bundle.validationRecord);
        await this.putVersionRecord(nextVersion);
        updatedCount += 1;
      }
    }

    for (const workedExample of params.workedExamples) {
      const existing = await this.findWorkedExample(workedExample.workedExampleId);
      if (!existing) {
        await this.putWorkedExample(workedExample);
        workedExamplesWrittenCount += 1;
      } else if (!isWorkedExampleEqualExceptTimestamps(existing, workedExample)) {
        await this.putWorkedExample({
          ...workedExample,
          createdAt: existing.createdAt,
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
    await this.sql.execute(
      `INSERT INTO question_bank_migrations (run_id, executed_at, payload_json) VALUES (?, ?, ?)
       ON CONFLICT(run_id) DO UPDATE SET executed_at = excluded.executed_at, payload_json = excluded.payload_json`,
      [finalizedReport.runId, finalizedReport.executedAt, cleanJson(finalizedReport)],
    );

    return { createdCount, updatedCount, unchangedSkippedCount, workedExamplesWrittenCount };
  }

  private async findPublicRecord(questionId: string): Promise<PublicQuestionRecord | null> {
    const result = await this.sql.query(
      'SELECT question_id, payload_json FROM question_bank_public WHERE question_id = ?',
      [questionId],
    );
    const row = result.rows[0];
    return row ? parsePayload<PublicQuestionRecord>(row) : null;
  }

  private async putPublicRecord(questionId: string, record: PublicQuestionRecord): Promise<void> {
    await this.sql.execute(
      `INSERT INTO question_bank_public (question_id, payload_json) VALUES (?, ?)
       ON CONFLICT(question_id) DO UPDATE SET payload_json = excluded.payload_json`,
      [questionId, cleanJson(record)],
    );
  }

  private async putConfidentialRecord(
    questionId: string,
    record: ConfidentialQuestionRecord,
  ): Promise<void> {
    await this.sql.execute(
      `INSERT INTO question_bank_confidential (question_id, payload_json) VALUES (?, ?)
       ON CONFLICT(question_id) DO UPDATE SET payload_json = excluded.payload_json`,
      [questionId, cleanJson(record)],
    );
  }

  private async putValidationRecord(
    questionId: string,
    record: QuestionValidationResult,
  ): Promise<void> {
    await this.sql.execute(
      `INSERT INTO question_bank_validation (question_id, payload_json) VALUES (?, ?)
       ON CONFLICT(question_id) DO UPDATE SET payload_json = excluded.payload_json`,
      [questionId, cleanJson(record)],
    );
  }

  private async putVersionRecord(record: QuestionVersionRecord): Promise<void> {
    await this.sql.execute(
      `INSERT INTO question_bank_versions (version_doc_id, question_id, payload_json) VALUES (?, ?, ?)
       ON CONFLICT(version_doc_id) DO UPDATE SET payload_json = excluded.payload_json`,
      [record.versionDocId, record.questionId, cleanJson(record)],
    );
  }

  private async findWorkedExample(id: string): Promise<WorkedExampleCatalogRecord | null> {
    const result = await this.sql.query(
      'SELECT worked_example_id, objective_id, payload_json FROM question_bank_worked_examples WHERE worked_example_id = ?',
      [id],
    );
    const row = result.rows[0];
    return row ? parsePayload<WorkedExampleCatalogRecord>(row) : null;
  }

  private async putWorkedExample(record: WorkedExampleCatalogRecord): Promise<void> {
    await this.sql.execute(
      `INSERT INTO question_bank_worked_examples (worked_example_id, objective_id, payload_json) VALUES (?, ?, ?)
       ON CONFLICT(worked_example_id) DO UPDATE SET objective_id = excluded.objective_id, payload_json = excluded.payload_json`,
      [record.workedExampleId, record.objectiveId, cleanJson(record)],
    );
  }
}
