import test from 'node:test';
import assert from 'node:assert/strict';
import type { ContentItem, ContentRelease, ItemReview } from '../../../content/ports';
import type { PublicQuestionRecord } from '../../../content/types/questionBank';
import { normalizeQuestionBankQuery } from '../../../content/lib/repositoryQuery';
import { TursoContentStore } from '../content';
import { FakeSqlClient, executeCount, queryRows } from './fakeSqlClient';

function makePublicRecord(questionId: string, overrides: Partial<PublicQuestionRecord> = {}): PublicQuestionRecord {
  return {
    questionId,
    legacyItemId: `legacy-${questionId}`,
    taskVersionId: `task-${questionId}`,
    variantFamilyId: 'family-sample',
    version: '1.0.0',
    schemaVersion: '1.0.0',
    objectiveId: 'objective-sample',
    objectiveCode: 'OBJ-SAMPLE',
    objectiveTitle: 'Synthetic objective',
    officialTopicId: null,
    officialSyllabusRef: null,
    officialPdfPage: null,
    cohort: 'P6_Standard',
    subject: 'Mathematics',
    level: 'P6',
    pathway: 'Standard',
    moeStrand: 'Number and Algebra',
    moeSubStrand: null,
    strand: 'Whole Numbers',
    topic: 'Sample topic',
    subtopic: 'Sample subtopic',
    stem: 'Synthetic question stem.',
    contextLabel: 'Sample context',
    format: 'numeric_input',
    optionsPublic: [],
    unitLabel: null,
    inputPlaceholder: null,
    hintsSafe: { L0: 'Synthetic hint zero.', L1: 'Synthetic hint one.', L2: 'Synthetic hint two.', L3: 'Synthetic hint three.' },
    difficulty: {
      numberComplexity: 1, steps: 1, abstraction: 1, representation: 1, contextFamiliarity: 1,
      reasoningDemand: 1, languageLoad: 1, scaffolding: 1, transferDemand: 1,
    },
    difficultyVersion: 'ws02-9axis-v1',
    difficultyBand: 'foundational',
    difficultyMean: 1,
    purpose: 'guided_practice',
    instructionalApproaches: [],
    slpDimensions: [],
    isTransferVariant: false,
    isRetentionVariant: false,
    transferContext: null,
    retentionRelevance: null,
    sourceProvenance: 'reviewer_authored',
    contentOrigin: 'original_instructional_strategy',
    legacyMappingFlag: 'none',
    scopeNote: null,
    authorOrGeneratorId: 'author-sample',
    approvalStatus: 'approved_published',
    publicationStatus: 'published',
    quarantineStatus: 'none',
    requiresHumanReview: false,
    isActive: true,
    createdAt: '2026-12-31T09:00:00.000Z',
    updatedAt: '2026-12-31T09:00:00.000Z',
    ...overrides,
  };
}

test('queryPublic returns one page at a time with a cursor', async () => {
  const client = new FakeSqlClient().onQuery(/FROM question_bank_public ORDER BY question_id ASC/, () =>
    queryRows(
      { question_id: 'q-a', payload_json: JSON.stringify(makePublicRecord('q-a')) },
      { question_id: 'q-b', payload_json: JSON.stringify(makePublicRecord('q-b')) },
      { question_id: 'q-c', payload_json: JSON.stringify(makePublicRecord('q-c')) },
    ));
  const store = new TursoContentStore(client);

  const first = await store.queryPublic(normalizeQuestionBankQuery({ limit: 2 }, false), false);
  assert.equal(first.source, 'injected_store');
  assert.equal(first.totalMatched, 3);
  assert.equal(first.hasMore, true);
  assert.equal(first.nextCursor, 'q-b');
  assert.deepEqual(first.items.map((item) => item.questionId), ['q-a', 'q-b']);

  const second = await store.queryPublic(
    normalizeQuestionBankQuery({ limit: 2, cursor: 'q-b' }, false),
    false,
  );
  assert.deepEqual(second.items.map((item) => item.questionId), ['q-c']);
  assert.equal(second.hasMore, false);
  assert.equal(second.nextCursor, null);
  assert.equal(client.calls.every((call) => call.kind === 'query'), true);
});

test('getPublicById hides unpublished records unless the caller may see them', async () => {
  const draft = makePublicRecord('q-draft', {
    publicationStatus: 'unpublished_draft',
    approvalStatus: 'draft',
    isActive: false,
  });
  const client = new FakeSqlClient().onQuery(/FROM question_bank_public WHERE question_id = \?/, () =>
    queryRows({ question_id: 'q-draft', payload_json: JSON.stringify(draft) }));
  const store = new TursoContentStore(client);

  assert.equal(await store.getPublicById('q-draft', false), null);
  const visible = await store.getPublicById('q-draft', true);
  assert.equal(visible?.questionId, 'q-draft');
  assert.deepEqual(client.calls[0]?.params, ['q-draft']);
  assert.equal(client.calls[0]?.sql.includes('q-draft'), false);
});

test('reviews keep one decision per review pass and items write bound values', async () => {
  const client = new FakeSqlClient()
    .onExecute(/^INSERT INTO content_review_signoffs/, () => executeCount(1))
    .onExecute(/^INSERT INTO items/, () => executeCount(1));
  const store = new TursoContentStore(client);
  const review: ItemReview = {
    itemId: 'item-sample',
    reviewerId: 'reviewer-sample',
    decision: 'approve',
    notes: 'Synthetic review note.',
    at: '2026-12-31T10:00:00.000Z',
    reviewPass: 1,
    contentHash: 'hash-sample',
  };
  const item: ContentItem = {
    id: 'item-sample',
    objectiveId: 'objective-sample',
    source: 'bank',
    difficulty: 2,
    stem: 'Synthetic stem.',
    format: 'short_answer',
    status: 'in_review',
    version: 1,
  };

  assert.equal(await store.putReviewIfAbsent(review), true);
  const signoff = client.calls[0];
  assert.ok(signoff);
  assert.ok(signoff.sql.includes('ON CONFLICT(item_id, review_pass) DO NOTHING'));
  assert.deepEqual(signoff.params, [
    'item-sample:1', 'item-sample', 1, 'hash-sample', 'reviewer-sample', 'approve',
    'Synthetic review note.', '2026-12-31T10:00:00.000Z',
  ]);
  assert.equal(signoff.sql.includes('item-sample'), false);

  await store.putItem(item);
  const insert = client.calls[1];
  assert.ok(insert);
  assert.ok(insert.sql.includes('ON CONFLICT(id) DO UPDATE SET'));
  assert.deepEqual(insert.params, [
    'item-sample', 'objective-sample', 'bank', 2, 'Synthetic stem.', 'short_answer', 'in_review', 1,
  ]);
});

test('release lookup reads the release and snapshot together and reports active state', async () => {
  const release: ContentRelease = {
    id: 'release-1',
    objectiveId: 'objective-sample',
    itemIds: ['item-1', 'item-2'],
    itemContentHashes: { 'item-1': 'hash-1', 'item-2': 'hash-2' },
    releasedBy: 'admin-sample',
    at: '2026-12-31T11:00:00.000Z',
    batchId: 'batch-sample',
    active: true,
  };
  const client = new FakeSqlClient()
    .onExecute(/^INSERT INTO releases/, () => executeCount(1))
    .onExecute(/^INSERT INTO content_release_snapshots/, () => executeCount(1))
    .onExecute(/^UPDATE content_release_snapshots SET active = 0/, () => executeCount(1))
    .onQuery(/FROM releases r JOIN content_release_snapshots s/, () =>
      queryRows({
        id: 'release-1',
        objective_id: 'objective-sample',
        item_ids_json: JSON.stringify(release.itemIds),
        released_by: 'admin-sample',
        at: '2026-12-31T11:00:00.000Z',
        batch_id: 'batch-sample',
        item_content_hashes_json: JSON.stringify(release.itemContentHashes),
        active: 1,
      }));
  const store = new TursoContentStore(client);

  await store.putRelease(release);
  assert.equal(client.calls[0]?.sql.includes('release-1'), false);
  assert.deepEqual(client.calls[0]?.params, [
    'release-1', 'objective-sample', JSON.stringify(['item-1', 'item-2']),
    'admin-sample', '2026-12-31T11:00:00.000Z',
  ]);
  assert.deepEqual(client.calls[1]?.params, [
    'release-1', 'batch-sample', JSON.stringify({ 'item-1': 'hash-1', 'item-2': 'hash-2' }), 1,
  ]);

  const releases = await store.listReleases('objective-sample');
  assert.equal(releases.length, 1);
  assert.deepEqual(releases[0], release);
  const query = client.calls[2];
  assert.ok(query);
  assert.ok(query.sql.includes('WHERE r.objective_id = ?'));
  assert.deepEqual(query.params, ['objective-sample']);

  await store.commitWithdrawalBatch(['release-1'], [], [], []);
  const withdraw = client.calls[3];
  assert.ok(withdraw);
  assert.equal(withdraw.sql, 'UPDATE content_release_snapshots SET active = 0 WHERE release_id = ?');
  assert.deepEqual(withdraw.params, ['release-1']);
});
