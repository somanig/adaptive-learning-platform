import assert from 'node:assert/strict';
import { prepareQuestionBankMigrationData } from '../lib/questionBankMigrationPrepare';
import { MemoryContentStore } from '../memory';
import type { ContentItem } from '../ports';
import type { CanonicalQuestionBundle } from '../types/questionBank';
import { isQuestionEligibleForStudentDelivery } from '../lib/questionBankPolicy';

const prepared = prepareQuestionBankMigrationData({
  targetFirebaseProjectId: 'synthetic-project',
  targetFirestoreDatabaseId: 'synthetic-database',
  timestampIso: '2026-06-01T00:00:00.000Z',
  runId: 'review-release-fixture',
});

const template = prepared.bundles.find((bundle) =>
  bundle.validationRecord.isValid
  && bundle.confidentialRecord.canonicalAnswer.trim().length > 0
  && !bundle.publicRecord.requiresHumanReview
  && isQuestionEligibleForStudentDelivery(bundle.publicRecord),
);

assert.ok(template, 'A valid synthetic bank question fixture must exist.');

export function cloneBundle(id: string, objectiveId: string): CanonicalQuestionBundle {
  const bundle = structuredClone(template!);
  bundle.publicRecord.questionId = id;
  bundle.publicRecord.legacyItemId = id;
  bundle.publicRecord.taskVersionId = id + '-version-1';
  bundle.publicRecord.objectiveId = objectiveId;
  bundle.publicRecord.objectiveTitle = 'Synthetic objective ' + objectiveId;
  bundle.confidentialRecord.questionId = id;
  bundle.confidentialRecord.legacyItemId = id;
  bundle.confidentialRecord.objectiveId = objectiveId;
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

export async function seedBankItem(
  store: MemoryContentStore,
  id: string,
  objectiveId = 'objective-synthetic-1',
  status: ContentItem['status'] = 'draft',
  mutate?: (bundle: CanonicalQuestionBundle) => void,
): Promise<ContentItem> {
  const bundle = cloneBundle(id, objectiveId);
  mutate?.(bundle);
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
    status,
    version: 1,
  };
  await store.putItem(item);
  return item;
}

export async function updateBankStem(
  store: MemoryContentStore,
  id: string,
  stem: string,
): Promise<void> {
  const current = await store.getPublicById(id, true);
  assert.ok(current);
  const confidential = await store.getConfidentialById(id);
  const validation = await store.getValidationById(id);
  const versions = await store.listVersionsByQuestionId(id);
  assert.ok(confidential && validation && versions.length > 0);
  const bundle = cloneBundle(id, current.objectiveId);
  bundle.publicRecord = { ...current, stem, updatedAt: '2026-06-02T00:00:00.000Z' };
  bundle.confidentialRecord = confidential;
  bundle.validationRecord = validation;
  bundle.versionRecord = {
    ...versions[0],
    versionDocId: 'version-' + id + '-edited',
    publicSnapshot: structuredClone(bundle.publicRecord),
    confidentialSnapshot: structuredClone(confidential),
  };
  await store.upsertBundlesIdempotent({
    bundles: [bundle],
    workedExamples: [],
    report: structuredClone(prepared.report),
  });
}

export function fixedOptions(prefix = 'synthetic'): {
  now: () => Date;
  createId: () => string;
} {
  let counter = 0;
  return {
    now: () => new Date('2026-12-31T12:00:00.000Z'),
    createId: () => prefix + '-' + (++counter),
  };
}

export const reviewer = { id: 'reviewer-synthetic-1', role: 'reviewer' as const };
export const reviewerTwo = { id: 'reviewer-synthetic-2', role: 'reviewer' as const };
export const admin = { id: 'admin-synthetic-1', role: 'admin' as const };
export const student = { id: 'student-synthetic-1', role: 'student' as const };
