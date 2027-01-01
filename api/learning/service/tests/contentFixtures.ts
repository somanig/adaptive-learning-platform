import { prepareQuestionBankMigrationData } from '../../../content/lib/questionBankMigrationPrepare';
import { MemoryContentStore } from '../../../content/memory';
import type { ContentItem } from '../../../content/ports';
import { releaseObjective } from '../../../content/reviewRelease';
import { decideItemReview, submitItemForReview } from '../../../content/reviewSignoff';
import type {
  CanonicalQuestionBundle,
  QuestionPurpose,
} from '../../../content/types/questionBank';

const prepared = prepareQuestionBankMigrationData({
  targetFirebaseProjectId: 'synthetic-project',
  targetFirestoreDatabaseId: 'synthetic-database',
  timestampIso: '2026-06-01T00:00:00.000Z',
  runId: 'learning-wire-fixture',
});

export interface SeedBankItemOptions {
  purpose?: QuestionPurpose;
  misconceptionIds?: string[];
}

export interface SeededBankItem {
  item: ContentItem;
  purpose: QuestionPurpose;
  canonicalAnswer: string;
}

const templates = new Map<QuestionPurpose, CanonicalQuestionBundle>();

function templateFor(purpose: QuestionPurpose): CanonicalQuestionBundle {
  const cached = templates.get(purpose);
  if (cached) return cached;
  const found = prepared.bundles.find((bundle) =>
    bundle.publicRecord.purpose === purpose
    && bundle.validationRecord.isValid
    && bundle.confidentialRecord.canonicalAnswer.trim().length > 0
    && !bundle.publicRecord.requiresHumanReview
    && bundle.publicRecord.publicationStatus === 'published',
  );
  if (!found) throw new Error('A valid synthetic ' + purpose + ' bank fixture is required.');
  const clone = structuredClone(found);
  templates.set(purpose, clone);
  return clone;
}

function cloneBundle(
  id: string,
  objectiveId: string,
  options: SeedBankItemOptions,
): CanonicalQuestionBundle {
  const purpose = options.purpose ?? 'guided_practice';
  const bundle = structuredClone(templateFor(purpose));
  bundle.publicRecord.questionId = id;
  bundle.publicRecord.legacyItemId = id;
  bundle.publicRecord.taskVersionId = id + '-version-1';
  bundle.publicRecord.objectiveId = objectiveId;
  bundle.publicRecord.objectiveTitle = 'Synthetic objective ' + objectiveId;
  bundle.publicRecord.purpose = purpose;
  bundle.publicRecord.isTransferVariant = purpose === 'transfer';
  bundle.publicRecord.isRetentionVariant = purpose === 'retention_check';
  bundle.confidentialRecord.questionId = id;
  bundle.confidentialRecord.legacyItemId = id;
  bundle.confidentialRecord.objectiveId = objectiveId;
  if (options.misconceptionIds) {
    bundle.confidentialRecord.misconceptionIds = [...options.misconceptionIds];
  }
  bundle.versionRecord.versionDocId = 'version-' + id;
  bundle.versionRecord.questionId = id;
  bundle.versionRecord.legacyItemId = id;
  bundle.versionRecord.objectiveId = objectiveId;
  bundle.versionRecord.publicSnapshot = structuredClone(bundle.publicRecord);
  bundle.versionRecord.confidentialSnapshot = structuredClone(bundle.confidentialRecord);
  bundle.validationRecord.questionId = id;
  bundle.validationRecord.legacyItemId = id;
  bundle.validationRecord.objectiveId = objectiveId;
  return bundle;
}

function fixedOptions(prefix: string): { now: () => Date; createId: () => string } {
  let counter = 0;
  return {
    now: () => new Date('2026-12-31T12:00:00.000Z'),
    createId: () => prefix + '-' + (++counter),
  };
}

/** Seeds one approved and released bank item for check-session and purpose tests. */
export async function seedReleasedBankItem(
  store: MemoryContentStore,
  id: string,
  objectiveId: string,
  options: SeedBankItemOptions = {},
): Promise<SeededBankItem> {
  const bundle = cloneBundle(id, objectiveId, options);
  await store.upsertBundlesIdempotent({
    bundles: [bundle],
    workedExamples: [],
    report: structuredClone(prepared.report),
  });
  const item: ContentItem = {
    id,
    objectiveId,
    source: 'bank',
    difficulty: bundle.publicRecord.difficultyLevel ?? 3,
    stem: bundle.publicRecord.stem,
    format: bundle.publicRecord.format,
    status: 'draft',
    version: 1,
  };
  await store.putItem(item);
  const reviewer = { id: 'reviewer-synthetic-1', role: 'reviewer' as const };
  const admin = { id: 'admin-synthetic-1', role: 'admin' as const };
  const submit = await submitItemForReview(store, id, reviewer, fixedOptions(id + '-submit'));
  if (!submit.ok) throw new Error(submit.error ?? 'Synthetic submit failed.');
  const approve = await decideItemReview(
    store,
    id,
    'approve',
    'Synthetic approval.',
    reviewer,
    fixedOptions(id + '-approve'),
  );
  if (!approve.ok) throw new Error(approve.error ?? 'Synthetic approval failed.');
  const release = await releaseObjective(store, objectiveId, admin, fixedOptions(id + '-release'));
  if (!release.ok) throw new Error(release.error ?? 'Synthetic release failed.');
  return {
    item,
    purpose: bundle.publicRecord.purpose,
    canonicalAnswer: bundle.confidentialRecord.canonicalAnswer,
  };
}
