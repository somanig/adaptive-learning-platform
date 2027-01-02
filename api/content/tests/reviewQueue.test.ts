import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryContentStore } from '../memory';
import {
  evaluateObjectiveReleaseGate,
  getObjectiveReleaseAuditForActor,
  getObjectiveReviewEventsForActor,
  getReviewQueue,
  getReviewQueueForActor,
  listObjectiveReleaseGates,
  listObjectiveReleaseGatesForActor,
} from '../reviewQueue';
import { decideItemReview, submitItemForReview } from '../reviewSignoff';
import type { CanonicalQuestionBundle } from '../types/questionBank';
import { fixedOptions, reviewer, seedBankItem, student } from './reviewReleaseFixtures';

test('review queue lists objective questions, answer, dimensions, checks and current sign-off', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'queue-item-a', 'queue-objective');
  const queue = await getReviewQueue(store, 'queue-objective');
  assert.ok(queue);
  assert.equal(queue.objective.id, 'queue-objective');
  assert.equal(queue.objective.title, 'Synthetic objective queue-objective');
  assert.equal(queue.objective.pathway, (await store.getPublicById('queue-item-a', true))?.pathway);
  assert.equal(queue.questions.length, 1);
  const question = queue.questions[0];
  assert.equal(question.id, 'queue-item-a');
  assert.ok(question.text.length > 0);
  assert.ok(question.answer.length > 0);
  assert.deepEqual(question.dimensions, ['curriculum', 'mathematics', 'hintSafety']);
  assert.ok(question.checks.some((entry) => entry.code === 'valid_answer' && entry.passed));
  assert.equal(question.signoff, null);
  assert.equal(queue.summary.total, 1);
  assert.equal(queue.summary.missing, 1);
});

test('review queue exposes a current decision and retains prior review history', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'queue-item-b', 'queue-objective');
  await submitItemForReview(store, 'queue-item-b', reviewer, fixedOptions('queue-submit'));
  const decision = await decideItemReview(
    store,
    'queue-item-b',
    'approve',
    'Synthetic approval.',
    reviewer,
    fixedOptions('queue-decision'),
  );
  assert.equal(decision.ok, true);
  const queue = await getReviewQueue(store, 'queue-objective');
  assert.ok(queue);
  assert.equal(queue.summary.approved, 1);
  assert.equal(queue.summary.missing, 0);
  assert.equal(queue.questions[0].signoff?.reviewerId, reviewer.id);
  assert.equal(queue.questions[0].reviews.length, 1);
});

test('review queue is scoped to one objective and excludes generated items', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'queue-item-a', 'objective-a');
  await seedBankItem(store, 'queue-item-b', 'objective-b');
  await store.putItem({
    id: 'generated-item',
    objectiveId: 'objective-a',
    source: 'generated',
    difficulty: 2,
    stem: 'Synthetic generated prompt.',
    format: 'numeric',
    status: 'draft',
    version: 1,
  });
  const first = await getReviewQueue(store, 'objective-a');
  const second = await getReviewQueue(store, 'objective-b');
  assert.ok(first && second);
  assert.deepEqual(first.questions.map((question) => question.id), ['queue-item-a']);
  assert.deepEqual(second.questions.map((question) => question.id), ['queue-item-b']);
});

test('review queue includes retired items for reviewer visibility but release gate excludes them', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'queue-live', 'queue-objective', 'draft');
  await seedBankItem(store, 'queue-retired', 'queue-objective', 'retired');
  const queue = await getReviewQueue(store, 'queue-objective');
  assert.ok(queue);
  assert.equal(queue.questions.length, 2);
  const gate = await evaluateObjectiveReleaseGate(store, 'queue-objective');
  assert.equal(gate.questionCount, 1);
  assert.equal(gate.canRelease, false);
  assert.ok(gate.reasons.some((reason) => reason.includes('queue-live')));
  assert.ok(!gate.issues.some((issue) => issue.itemId === 'queue-retired'));
});

test('release gate refuses an objective with no releasable bank items', async () => {
  const store = new MemoryContentStore();
  const gate = await evaluateObjectiveReleaseGate(store, 'objective-empty');
  assert.equal(gate.objectiveExists, false);
  assert.equal(gate.canRelease, false);
  assert.equal(gate.questionCount, 0);
  assert.ok(gate.issues.some((issue) => issue.code === 'objective_has_no_questions'));
});

test('release gate refuses a question with missing approval and lists exact blocking checks', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'gate-item-a', 'gate-objective');
  const gate = await evaluateObjectiveReleaseGate(store, 'gate-objective');
  assert.equal(gate.canRelease, false);
  assert.ok(gate.issues.some((issue) => issue.code === 'item:gate-item-a:missing_signoff'));
  assert.ok(gate.issues.some((issue) => issue.code === 'item:gate-item-a:not_approved'));
});

test('release gate refuses rejected sign-off and does not count it as approved', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'gate-rejected', 'gate-objective');
  await submitItemForReview(store, 'gate-rejected', reviewer, fixedOptions('submit-rejected'));
  await decideItemReview(
    store,
    'gate-rejected',
    'reject',
    'Synthetic correction required.',
    reviewer,
    fixedOptions('reject'),
  );
  const gate = await evaluateObjectiveReleaseGate(store, 'gate-objective');
  assert.equal(gate.canRelease, false);
  assert.equal(gate.approvedCount, 0);
  assert.ok(gate.issues.some((issue) => issue.code === 'item:gate-rejected:not_approved'));
});

test('release gate reports stale sign-off after content changes', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'gate-stale', 'gate-objective');
  await submitItemForReview(store, 'gate-stale', reviewer, fixedOptions('submit-stale'));
  await decideItemReview(
    store,
    'gate-stale',
    'approve',
    'Synthetic approval.',
    reviewer,
    fixedOptions('approve-stale'),
  );
  const approved = await evaluateObjectiveReleaseGate(store, 'gate-objective');
  assert.equal(approved.canRelease, true);

  const publicRecord = await store.getPublicById('gate-stale', true);
  assert.ok(publicRecord);
  const confidential = await store.getConfidentialById('gate-stale');
  const validation = await store.getValidationById('gate-stale');
  const versions = await store.listVersionsByQuestionId('gate-stale');
  assert.ok(confidential && validation && versions.length);
  const changed = {
    ...publicRecord,
    stem: 'Edited synthetic question content.',
    updatedAt: '2026-06-03T00:00:00.000Z',
  };
  await store.upsertBundlesIdempotent({
    bundles: [{
      publicRecord: changed,
      confidentialRecord: confidential,
      validationRecord: validation,
      versionRecord: {
        ...versions[0],
        versionDocId: 'version-gate-stale-edited',
        publicSnapshot: changed,
        confidentialSnapshot: confidential,
      },
    }],
    workedExamples: [],
    report: {
      ...(await store.listLatestMigrationReports(1))[0],
      runId: 'gate-stale-update',
    },
  });
  const stale = await evaluateObjectiveReleaseGate(store, 'gate-objective');
  assert.equal(stale.canRelease, false);
  assert.ok(stale.reasons.some((reason) => reason.includes('content changed after the last sign-off')));
});

test('objective release-gates listing returns stable objective summaries', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'list-item-b', 'objective-b');
  await seedBankItem(store, 'list-item-a', 'objective-a');
  const summaries = await listObjectiveReleaseGates(store);
  assert.deepEqual(summaries.map((summary) => summary.id), ['objective-a', 'objective-b']);
  assert.ok(summaries.every((summary) => summary.questionCount === 1));
  assert.ok(summaries.every((summary) => summary.pathway.length > 0));
  assert.ok(summaries.every((summary) => summary.gate.canRelease === false));
});

test('review queue returns null for an objective with no stored items', async () => {
  const store = new MemoryContentStore();
  assert.equal(await getReviewQueue(store, 'not-present'), null);
});


test('review queue and reporting queries enforce reviewer/admin actor roles', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'query-actor-item', 'query-actor-objective');
  assert.equal((await getReviewQueueForActor(store, 'query-actor-objective', student)).status, 403);
  assert.equal((await getReviewQueueForActor(store, 'query-actor-objective', reviewer)).status, 200);
  assert.equal((await getReviewQueueForActor(store, 'missing-objective', reviewer)).status, 404);
  assert.equal((await getReviewQueueForActor(store, 'query-actor-objective', { id: 'bad actor', role: 'reviewer' })).status, 400);
  assert.equal((await listObjectiveReleaseGatesForActor(store, student)).status, 403);
  assert.equal((await listObjectiveReleaseGatesForActor(store, reviewer)).status, 200);
  assert.equal((await getObjectiveReleaseAuditForActor(store, 'query-actor-objective', student)).status, 403);
  assert.equal((await getObjectiveReviewEventsForActor(store, 'query-actor-objective', reviewer)).status, 200);
});

function customize(stem: string, answer: string) {
  return (bundle: CanonicalQuestionBundle): void => {
    bundle.publicRecord.stem = stem;
    bundle.confidentialRecord.canonicalAnswer = answer;
    bundle.confidentialRecord.acceptedEquivalents = [];
    bundle.confidentialRecord.evaluator = {
      ...bundle.confidentialRecord.evaluator,
      evaluatorType: 'deterministic_fraction',
      canonicalAnswer: answer,
      acceptedEquivalents: [],
    };
    bundle.versionRecord.publicSnapshot = structuredClone(bundle.publicRecord);
    bundle.versionRecord.confidentialSnapshot = structuredClone(bundle.confidentialRecord);
  };
}

async function seedOrderingTopic(store: MemoryContentStore): Promise<void> {
  await seedBankItem(store, 'order-leak', 'order-objective', 'draft', (bundle) => {
    customize('Leaky stem L', '41/100')(bundle);
    bundle.publicRecord.hintsSafe.L1 = `The answer is ${bundle.confidentialRecord.canonicalAnswer}.`;
  });
  await seedBankItem(store, 'order-dup-a', 'order-objective', 'draft', customize('Shared wording D', '43/100'));
  await seedBankItem(store, 'order-dup-b', 'order-objective', 'draft', customize('Shared wording D', '47/100'));
  await seedBankItem(store, 'order-clean', 'order-objective', 'draft', customize('Clean stem C', '53/100'));
}

test('review queue puts flagged questions above clean ones and shows the reason', async () => {
  const store = new MemoryContentStore();
  await seedOrderingTopic(store);
  const queue = await getReviewQueue(store, 'order-objective');
  assert.ok(queue);
  assert.deepEqual(
    queue.questions.map((question) => question.id),
    ['order-leak', 'order-dup-a', 'order-dup-b', 'order-clean'],
  );
  assert.deepEqual(queue.questions.map((question) => question.ordinal), [0, 1, 2, 3]);
  const leak = queue.questions[0];
  assert.deepEqual(leak?.flags.map((flag) => flag.code), ['hint_leak']);
  assert.match(leak?.reasons[0] ?? '', /Hint L1/);
  assert.deepEqual(queue.questions[1]?.flags.map((flag) => flag.code), ['duplicate_stem']);
  assert.match(queue.questions[1]?.reasons[0] ?? '', /order-dup-b/);
  assert.deepEqual(queue.questions[3]?.flags, []);
  assert.deepEqual(queue.questions[3]?.reasons, []);
  assert.equal(queue.questions[3]?.reported, false);
});

test('a student-reported question sits above a flagged one', async () => {
  const store = new MemoryContentStore();
  await seedOrderingTopic(store);
  const queue = await getReviewQueue(store, 'order-objective', { reportedItemIds: ['order-clean'] });
  assert.ok(queue);
  const first = queue.questions[0];
  assert.equal(first?.id, 'order-clean');
  assert.equal(first?.reported, true);
  assert.equal(first?.ordinal, 0);
  assert.match(first?.reasons[0] ?? '', /student reported this question/i);
  assert.equal(queue.questions[1]?.id, 'order-leak');
});

test('the reviewer wrapper passes reported questions through', async () => {
  const store = new MemoryContentStore();
  await seedOrderingTopic(store);
  const result = await getReviewQueueForActor(store, 'order-objective', reviewer, {
    reportedItemIds: ['order-dup-b'],
  });
  assert.equal(result.ok, true);
  assert.equal(result.value?.questions[0]?.id, 'order-dup-b');
  assert.equal(result.value?.questions[0]?.reported, true);
});
