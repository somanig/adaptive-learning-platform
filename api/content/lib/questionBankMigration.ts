import type { ContentStore } from '../ports';
import type {
  CanonicalQuestionBundle,
  QuestionBankMigrationReport,
  WorkedExampleCatalogRecord,
} from '../types/questionBank';
import type { LearningObjective, MoeSyllabusTopic } from '../types/domain';
import {
  prepareQuestionBankMigrationData,
  type RunQuestionBankMigrationResult,
} from './questionBankMigrationPrepare';

export { prepareQuestionBankMigrationData };
export type { RunQuestionBankMigrationResult };

export class ContentStoreNotConfiguredError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'ContentStoreNotConfiguredError';
  }
}

export interface RunQuestionBankMigrationOptions {
  dryRun?: boolean;
  store?: ContentStore;
  objectives?: ReadonlyArray<LearningObjective>;
  syllabusTopics?: ReadonlyArray<MoeSyllabusTopic>;
  timestampIso?: string;
  runId?: string;
  targetFirebaseProjectId?: string | null;
  targetFirestoreDatabaseId?: string | null;
}

export async function runQuestionBankMigration(
  options: RunQuestionBankMigrationOptions = {},
): Promise<RunQuestionBankMigrationResult> {
  const dryRun = options.dryRun !== false;

  const prepared = prepareQuestionBankMigrationData({
    objectives: options.objectives,
    syllabusTopics: options.syllabusTopics,
    timestampIso: options.timestampIso,
    runId: options.runId,
    targetFirebaseProjectId: options.targetFirebaseProjectId ?? null,
    targetFirestoreDatabaseId: options.targetFirestoreDatabaseId ?? null,
  });

  if (dryRun) {
    return prepared;
  }

  const store = options.store;
  if (!store) {
    throw new ContentStoreNotConfiguredError(
      'Cannot execute live content-store migration without a configured store. Run with dryRun: true or inject a ContentStore.',
    );
  }

  const executableReport: QuestionBankMigrationReport = {
    ...prepared.report,
    dryRun: false,
    storageTarget: store.sourceKind,
  };

  const upsertSummary = await store.upsertBundlesIdempotent({
    bundles: prepared.bundles,
    workedExamples: prepared.workedExamples,
    report: executableReport,
  });

  executableReport.counts.createdCount = upsertSummary.createdCount;
  executableReport.counts.updatedCount = upsertSummary.updatedCount;
  executableReport.counts.unchangedSkippedCount = upsertSummary.unchangedSkippedCount;

  return {
    report: executableReport,
    bundles: prepared.bundles,
    workedExamples: prepared.workedExamples,
  };
}

export type {
  CanonicalQuestionBundle,
  WorkedExampleCatalogRecord,
  QuestionBankMigrationReport,
};
