import crypto from 'node:crypto';
import { CURRICULUM_OBJECTIVES } from '../data/curriculum';
import { MOE_SYLLABUS_TOPICS } from '../../src/data/moeSyllabus2025';
import type { LearningObjective, MoeSyllabusTopic, PracticeItem } from '../../src/types/domain';
import {
  QUESTION_BANK_SCHEMA_VERSION,
  type CanonicalQuestionBundle,
  type DuplicateSourceItemGroup,
  type LegacyOrFlaggedObjectiveReport,
  type QuestionBankMigrationReport,
  type QuestionValidationResult,
  type WorkedExampleCatalogRecord,
} from '../../src/types/questionBank';
import { loadServerEnv, type ServerEnvConfig } from './env';
import { FirebaseAdminNotConfiguredError, getAdminFirestore } from './firebaseAdmin';
import {
  FirestoreQuestionBankStore,
  type QuestionBankBackingStore,
} from './questionBankRepository';
import {
  buildCanonicalQuestionBundle,
  buildContentHashInput,
  buildWorkedExampleCatalogRecord,
  cohortKeyForLevelPathway,
  computeSha256,
} from './questionBankValidator';

export interface RunQuestionBankMigrationOptions {
  dryRun?: boolean;
  env?: ServerEnvConfig;
  store?: QuestionBankBackingStore;
  objectives?: ReadonlyArray<LearningObjective>;
  syllabusTopics?: ReadonlyArray<MoeSyllabusTopic>;
  timestampIso?: string;
  runId?: string;
}

export interface RunQuestionBankMigrationResult {
  report: QuestionBankMigrationReport;
  bundles: CanonicalQuestionBundle[];
  workedExamples: WorkedExampleCatalogRecord[];
}

function incrementBucket(record: Record<string, number>, key: string): void {
  record[key] = (record[key] ?? 0) + 1;
}

export function prepareQuestionBankMigrationData(params: {
  objectives?: ReadonlyArray<LearningObjective>;
  syllabusTopics?: ReadonlyArray<MoeSyllabusTopic>;
  timestampIso?: string;
  runId?: string;
  targetFirebaseProjectId: string | null;
  targetFirestoreDatabaseId: string | null;
}): RunQuestionBankMigrationResult {
  const objectives = params.objectives ?? CURRICULUM_OBJECTIVES;
  const syllabusTopics = params.syllabusTopics ?? MOE_SYLLABUS_TOPICS;
  const timestampIso = params.timestampIso ?? new Date().toISOString();
  const runId =
    params.runId ??
    `qb_mig_${timestampIso.replace(/[^0-9]/g, '').slice(0, 14)}_${crypto.randomBytes(3).toString('hex')}`;

  const topicMap = new Map<string, MoeSyllabusTopic>(syllabusTopics.map((t) => [t.id, t]));

  // Pass 1: Detect duplicate PracticeItem.id collisions across the entire corpus.
  const idOccurrences = new Map<
    string,
    Array<{ objective: LearningObjective; item: PracticeItem }>
  >();

  let totalSourceItemCount = 0;
  for (const obj of objectives) {
    const items = [
      ...obj.guidedItems,
      ...obj.independentItems,
      ...(obj.transferItem ? [obj.transferItem] : []),
      ...(obj.retentionItem ? [obj.retentionItem] : []),
    ];
    totalSourceItemCount += items.length;
    for (const item of items) {
      const existing = idOccurrences.get(item.id) ?? [];
      existing.push({ objective: obj, item });
      idOccurrences.set(item.id, existing);
    }
  }

  const duplicateSourceItemIds: DuplicateSourceItemGroup[] = [];
  for (const [legacyItemId, occs] of idOccurrences.entries()) {
    if (occs.length > 1) {
      duplicateSourceItemIds.push({
        legacyItemId,
        occurrences: occs.map(({ objective, item }) => ({
          questionId: `${objective.id}__${item.id}`,
          objectiveId: objective.id,
          officialTopicId: objective.officialTopicId ?? null,
          cohort: cohortKeyForLevelPathway(objective.level, objective.pathway),
          promptPreview: item.prompt.slice(0, 90),
        })),
      });
    }
  }
  duplicateSourceItemIds.sort((a, b) => a.legacyItemId.localeCompare(b.legacyItemId));

  // Pass 2: Build canonical bundles + separate worked examples + aggregations.
  const bundles: CanonicalQuestionBundle[] = [];
  const workedExamples: WorkedExampleCatalogRecord[] = [];
  const coveredOfficialTopicIds = new Set<string>();
  const coveredObjectiveIds = new Set<string>();
  const byCohort: Record<string, number> = {};
  const byPurpose: Record<string, number> = {};
  const byFormat: Record<string, number> = {};
  const byApprovalStatus: Record<string, number> = {};
  const byPublicationStatus: Record<string, number> = {};
  const byQuarantineStatus: Record<string, number> = {};
  const flaggedLegacyRecords: LegacyOrFlaggedObjectiveReport[] = [];
  const invalidRecords: QuestionValidationResult[] = [];
  const warningRecordsSummary: QuestionBankMigrationReport['warningRecordsSummary'] = [];

  const contentHashBuckets = new Map<string, string[]>();
  const stemHashBuckets = new Map<string, string[]>();

  let totalGuidedQuestions = 0;
  let totalIndependentQuestions = 0;
  let totalTransferQuestions = 0;
  let totalRetentionQuestions = 0;

  for (const obj of objectives) {
    coveredObjectiveIds.add(obj.id);
    if (obj.officialTopicId && topicMap.has(obj.officialTopicId)) {
      coveredOfficialTopicIds.add(obj.officialTopicId);
    }

    const we = buildWorkedExampleCatalogRecord(obj, timestampIso);
    if (we) {
      workedExamples.push(we);
    }

    const transferList = obj.transferItem ? [obj.transferItem] : [];
    const retentionList = obj.retentionItem ? [obj.retentionItem] : [];
    const objItems = [
      ...obj.guidedItems,
      ...obj.independentItems,
      ...transferList,
      ...retentionList,
    ];
    totalGuidedQuestions += obj.guidedItems.length;
    totalIndependentQuestions += obj.independentItems.length;
    totalTransferQuestions += transferList.length;
    totalRetentionQuestions += retentionList.length;

    const objQuestionIds: string[] = [];

    for (const item of objItems) {
      const occurrences = idOccurrences.get(item.id) ?? [];
      const collidingSourceItemId = occurrences.length > 1;
      const collisionGroupQuestionIds = collidingSourceItemId
        ? occurrences.map((occ) => `${occ.objective.id}__${occ.item.id}`)
        : [item.id];
      const questionId = collidingSourceItemId ? `${obj.id}__${item.id}` : item.id;
      objQuestionIds.push(questionId);

      const bundle = buildCanonicalQuestionBundle({
        questionId,
        objective: obj,
        item,
        topicMap,
        collidingSourceItemId,
        collisionGroupQuestionIds,
        timestampIso,
      });

      bundles.push(bundle);

      incrementBucket(byCohort, bundle.publicRecord.cohort);
      incrementBucket(byPurpose, bundle.publicRecord.purpose);
      incrementBucket(byFormat, bundle.publicRecord.format);
      incrementBucket(byApprovalStatus, bundle.publicRecord.approvalStatus);
      incrementBucket(byPublicationStatus, bundle.publicRecord.publicationStatus);
      incrementBucket(byQuarantineStatus, bundle.publicRecord.quarantineStatus);

      const cHash = bundle.confidentialRecord.duplicateMetadata.contentHash;
      const cList = contentHashBuckets.get(cHash) ?? [];
      cList.push(questionId);
      contentHashBuckets.set(cHash, cList);

      const sHash = bundle.confidentialRecord.duplicateMetadata.stemNormalizedHash;
      const sList = stemHashBuckets.get(sHash) ?? [];
      sList.push(questionId);
      stemHashBuckets.set(sHash, sList);

      if (!bundle.validationRecord.isValid) {
        invalidRecords.push(bundle.validationRecord);
      }
      if (bundle.validationRecord.hasWarnings) {
        warningRecordsSummary.push({
          questionId,
          objectiveId: obj.id,
          warningCodes: bundle.validationRecord.issues
            .filter((i) => i.severity === 'warning')
            .map((i) => i.code),
        });
      }
    }

    const linkedTopic = obj.officialTopicId ? topicMap.get(obj.officialTopicId) : undefined;
    const cohortMismatch =
      linkedTopic &&
      (linkedTopic.level !== obj.level || linkedTopic.pathway !== obj.pathway);

    if (obj.contentOrigin === 'legacy_demo_needs_remapping' || !linkedTopic || cohortMismatch) {
      flaggedLegacyRecords.push({
        objectiveId: obj.id,
        level: obj.level,
        pathway: obj.pathway,
        officialTopicId: obj.officialTopicId ?? null,
        contentOrigin: obj.contentOrigin ?? 'temp_demo',
        flagReason:
          obj.scopeNote ??
          (!linkedTopic
            ? 'Missing or unmapped officialTopicId'
            : `Objective cohort ${obj.level}_${obj.pathway} does not match official topic ${linkedTopic.id} (${linkedTopic.cohort})`),
        recommendedTargetCohort: linkedTopic ? linkedTopic.cohort : undefined,
        recommendedTargetTopicId: linkedTopic ? linkedTopic.id : undefined,
        affectedQuestionIds: objQuestionIds,
      });
    }
  }

  const exactContentDuplicates = Array.from(contentHashBuckets.entries())
    .filter(([, ids]) => ids.length > 1)
    .map(([contentHash, questionIds]) => ({ contentHash, questionIds }));

  const nearDuplicatePrompts = Array.from(stemHashBuckets.entries())
    .filter(([, ids]) => ids.length > 1)
    .map(([stemNormalizedHash, questionIds]) => ({ stemNormalizedHash, questionIds }));

  // Pass 3: Strict deterministic reconciliation check.
  const mismatches: string[] = [];
  if (bundles.length !== totalSourceItemCount) {
    mismatches.push(
      `Bundle count (${bundles.length}) !== source item count (${totalSourceItemCount}).`,
    );
  }
  const uniqueQuestionIds = new Set(bundles.map((b) => b.publicRecord.questionId));
  if (uniqueQuestionIds.size !== bundles.length) {
    mismatches.push(
      `Duplicate canonical questionIds found: ${uniqueQuestionIds.size} unique for ${bundles.length} bundles.`,
    );
  }
  if (coveredObjectiveIds.size !== objectives.length) {
    mismatches.push(
      `Covered objectives (${coveredObjectiveIds.size}) !== total objectives (${objectives.length}).`,
    );
  }

  let allContentHashesVerified = true;
  const itemLookup = new Map<string, { obj: LearningObjective; item: PracticeItem }>();
  for (const obj of objectives) {
    const items = [
      ...obj.guidedItems,
      ...obj.independentItems,
      ...(obj.transferItem ? [obj.transferItem] : []),
      ...(obj.retentionItem ? [obj.retentionItem] : []),
    ];
    for (const item of items) {
      itemLookup.set(`${obj.id}::${item.id}`, { obj, item });
    }
  }
  for (const bundle of bundles) {
    const source = itemLookup.get(
      `${bundle.publicRecord.objectiveId}::${bundle.publicRecord.legacyItemId}`,
    );
    if (!source) {
      allContentHashesVerified = false;
      mismatches.push(`Missing source pair for ${bundle.publicRecord.questionId}.`);
      continue;
    }
    const recomputed = computeSha256(buildContentHashInput(source.obj, source.item));
    if (recomputed !== bundle.confidentialRecord.duplicateMetadata.contentHash) {
      allContentHashesVerified = false;
      mismatches.push(`Content hash mismatch for ${bundle.publicRecord.questionId}.`);
    }
  }

  const validQuestionsCount = bundles.filter((b) => b.validationRecord.isValid).length;
  const questionsWithWarningsCount = bundles.filter((b) => b.validationRecord.hasWarnings).length;
  const quarantinedBundles = bundles.filter(
    (b) => b.publicRecord.quarantineStatus !== 'none',
  );
  const publishedStudentSafeCount = bundles.filter(
    (b) =>
      b.publicRecord.publicationStatus === 'published' &&
      b.publicRecord.isActive &&
      b.publicRecord.quarantineStatus === 'none',
  ).length;
  const humanReviewRequiredQuestionIds = bundles
    .filter((b) => b.publicRecord.requiresHumanReview)
    .map((b) => b.publicRecord.questionId);

  let totalHintLeakWarnings = 0;
  let genuineLeakCount = 0;
  let falsePositiveCount = 0;
  let ambiguousHumanReviewCount = 0;
  for (const bundle of bundles) {
    for (const iss of bundle.validationRecord.issues) {
      if (iss.code !== 'HINT_ANSWER_LEAK_WARNING') continue;
      totalHintLeakWarnings += 1;
      if (iss.auditClassification === 'genuine_leak') genuineLeakCount += 1;
      else if (iss.auditClassification === 'false_positive') falsePositiveCount += 1;
      else ambiguousHumanReviewCount += 1;
    }
  }

  const report: QuestionBankMigrationReport = {
    runId,
    dryRun: true,
    executedAt: timestampIso,
    schemaVersion: QUESTION_BANK_SCHEMA_VERSION,
    targetFirebaseProjectId: params.targetFirebaseProjectId,
    targetFirestoreDatabaseId: params.targetFirestoreDatabaseId,
    storageTarget: 'dry_run_only',
    counts: {
      totalObjectivesScanned: objectives.length,
      totalOfficialTopicsCovered: coveredOfficialTopicIds.size,
      totalQuestionsExtracted: bundles.length,
      totalGuidedQuestions,
      totalIndependentQuestions,
      totalTransferQuestions,
      totalRetentionQuestions,
      workedExamplesCountSeparate: workedExamples.length,
      validQuestionsCount,
      invalidQuestionsCount: invalidRecords.length,
      questionsWithWarningsCount,
      quarantinedQuestionsCount: quarantinedBundles.length,
      publishedStudentSafeCount,
      duplicateSourceItemIdGroupsCount: duplicateSourceItemIds.length,
      exactContentDuplicatesCount: exactContentDuplicates.length,
      nearDuplicatePromptsCount: nearDuplicatePrompts.length,
      legacyFlaggedObjectivesCount: flaggedLegacyRecords.length,
      createdCount: 0,
      updatedCount: 0,
      unchangedSkippedCount: 0,
    },
    byCohort,
    byPurpose,
    byFormat,
    byApprovalStatus,
    byPublicationStatus,
    byQuarantineStatus,
    hintAuditSummary: {
      totalHintLeakWarnings,
      genuineLeakCount,
      falsePositiveCount,
      ambiguousHumanReviewCount,
      quarantinedQuestionIds: quarantinedBundles.map((b) => b.publicRecord.questionId),
      humanReviewRequiredQuestionIds,
    },
    duplicateSourceItemIds,
    exactContentDuplicates,
    nearDuplicatePrompts,
    flaggedLegacyRecords,
    invalidRecords,
    warningRecordsSummary,
    reconciliation: {
      sourceCountMatchesMigratedCount: bundles.length === totalSourceItemCount && uniqueQuestionIds.size === bundles.length,
      allSourceObjectivesAccountedFor: coveredObjectiveIds.size === objectives.length,
      allContentHashesVerified,
      mismatches,
    },
  };

  return { report, bundles, workedExamples };
}

export async function runQuestionBankMigration(
  options: RunQuestionBankMigrationOptions = {},
): Promise<RunQuestionBankMigrationResult> {
  const dryRun = options.dryRun !== false;
  const env = options.env ?? loadServerEnv();

  const prepared = prepareQuestionBankMigrationData({
    objectives: options.objectives,
    syllabusTopics: options.syllabusTopics,
    timestampIso: options.timestampIso,
    runId: options.runId,
    targetFirebaseProjectId: env.firebaseProjectId,
    targetFirestoreDatabaseId: env.firebaseDatabaseId,
  });

  if (dryRun) {
    return prepared;
  }

  let store: QuestionBankBackingStore | null = options.store ?? null;
  if (!store) {
    const db = getAdminFirestore(env);
    if (!db) {
      throw new FirebaseAdminNotConfiguredError(
        'Cannot execute live Firestore migration without configured Firebase Admin credentials. Run with dryRun: true or configure server Admin credentials.',
      );
    }
    store = new FirestoreQuestionBankStore(db);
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
