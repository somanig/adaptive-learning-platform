import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryContentStore } from '../../../content/memory';
import { QuestionBankRepository } from '../../../content/questionBankRepository';
import type { TaskPurpose } from '../../../content/types/domain';
import { defaultAnswerChecker } from '../../../practice/answerChecker';
import { MemoryPracticeStore } from '../../../practice/memory';
import { startSession } from '../../../practice/sessions';
import { DEFAULT_ADAPTIVE_CONFIG } from '../../config';
import { LearningEngine } from '../../engine';
import { MemoryAttemptsReader, MemoryMasteryStore, MemoryQuestionChooser } from '../../memory';
import { makeQuestion } from '../../tests/helpers';
import { submitAttempt, type LearningWireDeps } from '../index';
import { seedReleasedBankItem, type SeededBankItem } from './contentFixtures';

const LEARNER = 'learner-sample-059';
// P1 Core objectives. The first has the misconception codes the bank fixtures use.
const TARGET = 'p1_number_bonds_10';
const OTHER = 'p1_2d_shapes';
const MISCONCEPTION = 'off_by_one_bond';
const START = '2026-01-01T00:00:00.000Z';

function questionFor(objectiveId: string, purpose: TaskPurpose) {
  return makeQuestion({
    questionId: objectiveId + '-' + purpose,
    objectiveId,
    purpose,
    level: 'P1',
    pathway: 'Core',
    variantFamilyId: objectiveId + '-' + purpose + '-family',
  });
}

const QUESTIONS = [
  questionFor(TARGET, 'guided_practice'),
  questionFor(TARGET, 'independent_check'),
  questionFor(TARGET, 'transfer'),
  questionFor(TARGET, 'retention_check'),
  questionFor(OTHER, 'guided_practice'),
  questionFor(OTHER, 'independent_check'),
];

interface Ctx {
  contentStore: MemoryContentStore;
  practiceStore: MemoryPracticeStore;
  engine: LearningEngine;
  deps: LearningWireDeps;
  clock: { now: string };
}

function setup(): Ctx {
  const contentStore = new MemoryContentStore();
  const practiceStore = new MemoryPracticeStore();
  const clock = { now: START };
  const engine = new LearningEngine(
    new MemoryAttemptsReader(),
    new MemoryMasteryStore(),
    new MemoryQuestionChooser(QUESTIONS),
    DEFAULT_ADAPTIVE_CONFIG,
    () => new Date(clock.now),
  );
  const deps: LearningWireDeps = {
    practiceStore,
    answerChecker: defaultAnswerChecker,
    contentStore,
    engine,
    questionBank: new QuestionBankRepository({ store: contentStore }),
    clock: () => new Date(clock.now),
  };
  return { contentStore, practiceStore, engine, deps, clock };
}

async function openSession(
  ctx: Ctx,
  id: string,
  objectiveId: string,
  kind: 'practice' | 'check' = 'practice',
): Promise<void> {
  await startSession(ctx.practiceStore, {
    id,
    learnerId: LEARNER,
    kind,
    objectiveId,
    startedAt: START,
  });
}

interface AttemptSpec {
  attemptId: string;
  sessionId: string;
  objectiveId: string;
  itemId?: string;
  generatedItemId?: string;
  answer: string;
  response: string;
  at: string;
  mode?: 'guided' | 'independent' | 'transfer' | 'retention';
  hintsUsed?: number;
  evidenceGroupId?: string;
  misconceptionCode?: string;
}

async function attempt(ctx: Ctx, spec: AttemptSpec) {
  return submitAttempt(ctx.deps, {
    attemptId: spec.attemptId,
    sessionId: spec.sessionId,
    learnerId: LEARNER,
    itemId: spec.itemId,
    generatedItemId: spec.generatedItemId,
    objectiveId: spec.objectiveId,
    question: { text: 'Synthetic question.', answer: spec.answer, format: 'numeric' },
    response: spec.response,
    hintsUsed: spec.hintsUsed ?? 0,
    at: spec.at,
    grade: 'P1',
    pathway: 'Core',
    mode: spec.mode,
    evidenceGroupId: spec.evidenceGroupId,
    misconceptionCode: spec.misconceptionCode,
  });
}

async function seedTargetItems(ctx: Ctx): Promise<{
  guided: SeededBankItem;
  independent: SeededBankItem;
  transfer: SeededBankItem;
  retention: SeededBankItem;
}> {
  const guided = await seedReleasedBankItem(ctx.contentStore, 'target-guided-1', TARGET, {
    purpose: 'guided_practice',
  });
  const independent = await seedReleasedBankItem(ctx.contentStore, 'target-independent-1', TARGET, {
    purpose: 'independent_check',
  });
  const transfer = await seedReleasedBankItem(ctx.contentStore, 'target-transfer-1', TARGET, {
    purpose: 'transfer',
  });
  const retention = await seedReleasedBankItem(ctx.contentStore, 'target-retention-1', TARGET, {
    purpose: 'retention_check',
  });
  return { guided, independent, transfer, retention };
}

test('misconception stays through guided work and clears only on a fresh independent re-check', async () => {
  const ctx = setup();
  const items = await seedTargetItems(ctx);

  await openSession(ctx, 'session-1', TARGET);
  const wrong = await attempt(ctx, {
    attemptId: 'attempt-1',
    sessionId: 'session-1',
    objectiveId: TARGET,
    itemId: items.guided.item.id,
    answer: items.guided.canonicalAnswer,
    response: '999',
    at: '2026-01-01T00:00:00.000Z',
    evidenceGroupId: 'guided-group',
    misconceptionCode: MISCONCEPTION,
  });
  assert.equal(wrong.mode, 'guided');
  assert.equal(wrong.outcome, 'incorrect');
  assert.deepEqual(wrong.mastery.progress.misconceptionTags, [MISCONCEPTION]);
  assert.equal(wrong.nextItem.objectiveId, TARGET);
  assert.equal(wrong.nextItem.reasonType, 'remediation');
  assert.equal(wrong.nextItem.question?.purpose, 'guided_practice');

  await openSession(ctx, 'session-2', TARGET);
  const guidedCorrect = await attempt(ctx, {
    attemptId: 'attempt-2',
    sessionId: 'session-2',
    objectiveId: TARGET,
    itemId: items.guided.item.id,
    answer: items.guided.canonicalAnswer,
    response: items.guided.canonicalAnswer,
    at: '2026-01-02T00:00:00.000Z',
    evidenceGroupId: 'guided-group',
  });
  assert.equal(guidedCorrect.mode, 'guided');
  assert.deepEqual(guidedCorrect.resolvedMisconceptionCodes, []);
  assert.deepEqual(guidedCorrect.mastery.progress.misconceptionTags, [MISCONCEPTION]);
  assert.equal(guidedCorrect.nextItem.reasonType, 'remediation');

  await openSession(ctx, 'session-2b', TARGET);
  const supported = await attempt(ctx, {
    attemptId: 'attempt-2b',
    sessionId: 'session-2b',
    objectiveId: TARGET,
    itemId: items.independent.item.id,
    answer: items.independent.canonicalAnswer,
    response: items.independent.canonicalAnswer,
    at: '2026-01-02T12:00:00.000Z',
    hintsUsed: 1,
    evidenceGroupId: 'recheck-group',
  });
  assert.equal(supported.mode, 'independent');
  assert.deepEqual(supported.resolvedMisconceptionCodes, []);
  assert.deepEqual(supported.mastery.progress.misconceptionTags, [MISCONCEPTION]);
  assert.equal(supported.nextItem.reasonType, 'remediation');

  await openSession(ctx, 'session-3', TARGET);
  const recheck = await attempt(ctx, {
    attemptId: 'attempt-3',
    sessionId: 'session-3',
    objectiveId: TARGET,
    itemId: items.independent.item.id,
    answer: items.independent.canonicalAnswer,
    response: items.independent.canonicalAnswer,
    at: '2026-01-03T00:00:00.000Z',
    evidenceGroupId: 'recheck-group',
  });
  assert.equal(recheck.mode, 'independent');
  assert.deepEqual(recheck.resolvedMisconceptionCodes, [MISCONCEPTION]);
  assert.deepEqual(recheck.mastery.progress.misconceptionTags, []);
  assert.equal(recheck.nextItem.objectiveId, TARGET);
  assert.equal(recheck.nextItem.reasonType, 'transfer_check');
  assert.equal(recheck.nextItem.question?.purpose, 'transfer');
});

test('an unrelated correct answer does not clear a misconception', async () => {
  const ctx = setup();
  const guided = await seedReleasedBankItem(ctx.contentStore, 'target-guided-2', TARGET, {
    purpose: 'guided_practice',
  });
  const unrelated = await seedReleasedBankItem(ctx.contentStore, 'target-independent-2', TARGET, {
    purpose: 'independent_check',
    misconceptionIds: ['unrelated_code'],
  });

  await openSession(ctx, 'session-1', TARGET);
  await attempt(ctx, {
    attemptId: 'attempt-1',
    sessionId: 'session-1',
    objectiveId: TARGET,
    itemId: guided.item.id,
    answer: guided.canonicalAnswer,
    response: '999',
    at: '2026-01-01T00:00:00.000Z',
    evidenceGroupId: 'guided-group',
    misconceptionCode: MISCONCEPTION,
  });

  await openSession(ctx, 'session-2', TARGET);
  const result = await attempt(ctx, {
    attemptId: 'attempt-2',
    sessionId: 'session-2',
    objectiveId: TARGET,
    itemId: unrelated.item.id,
    answer: unrelated.canonicalAnswer,
    response: unrelated.canonicalAnswer,
    at: '2026-01-02T00:00:00.000Z',
    evidenceGroupId: 'unrelated-group',
  });
  assert.equal(result.mode, 'independent');
  assert.deepEqual(result.resolvedMisconceptionCodes, []);
  assert.deepEqual(result.mastery.progress.misconceptionTags, [MISCONCEPTION]);
  assert.equal(result.nextItem.reasonType, 'remediation');
});

test('transfer evidence is asked for only after independent evidence', async () => {
  const ctx = setup();
  const items = await seedTargetItems(ctx);

  await openSession(ctx, 'session-1', TARGET);
  const guided = await attempt(ctx, {
    attemptId: 'attempt-1',
    sessionId: 'session-1',
    objectiveId: TARGET,
    itemId: items.guided.item.id,
    answer: items.guided.canonicalAnswer,
    response: items.guided.canonicalAnswer,
    at: '2026-01-01T00:00:00.000Z',
    evidenceGroupId: 'guided-group',
  });
  assert.notEqual(guided.nextItem.reasonType, 'transfer_check');

  await openSession(ctx, 'session-2', TARGET);
  const independent = await attempt(ctx, {
    attemptId: 'attempt-2',
    sessionId: 'session-2',
    objectiveId: TARGET,
    itemId: items.independent.item.id,
    answer: items.independent.canonicalAnswer,
    response: items.independent.canonicalAnswer,
    at: '2026-01-02T00:00:00.000Z',
    evidenceGroupId: 'independent-group',
  });
  assert.equal(independent.mastery.state, 'approaching_independent');
  assert.equal(independent.nextItem.reasonType, 'transfer_check');
  assert.equal(independent.nextItem.question?.purpose, 'transfer');

  await openSession(ctx, 'session-3', TARGET);
  const transfer = await attempt(ctx, {
    attemptId: 'attempt-3',
    sessionId: 'session-3',
    objectiveId: TARGET,
    itemId: items.transfer.item.id,
    answer: items.transfer.canonicalAnswer,
    response: items.transfer.canonicalAnswer,
    at: '2026-01-03T00:00:00.000Z',
    evidenceGroupId: 'transfer-group',
  });
  assert.equal(transfer.mode, 'transfer');
  assert.equal(transfer.mastery.state, 'approaching_independent');
  assert.equal(transfer.mastery.progress.transferTotal, 1);
  assert.equal(transfer.mastery.progress.transferCorrect, 1);
});

test('spacing changes the next activity only when next_review_at is due', async () => {
  const ctx = setup();
  const items = await seedTargetItems(ctx);

  await openSession(ctx, 'check-1', TARGET, 'check');
  const guided = await attempt(ctx, {
    attemptId: 'check-attempt-1',
    sessionId: 'check-1',
    objectiveId: TARGET,
    itemId: items.guided.item.id,
    answer: items.guided.canonicalAnswer,
    response: items.guided.canonicalAnswer,
    at: '2026-01-01T00:00:00.000Z',
    evidenceGroupId: 'check-group-1',
  });
  assert.equal(guided.mode, 'guided');

  await openSession(ctx, 'check-2', TARGET, 'check');
  const independent = await attempt(ctx, {
    attemptId: 'check-attempt-2',
    sessionId: 'check-2',
    objectiveId: TARGET,
    itemId: items.independent.item.id,
    answer: items.independent.canonicalAnswer,
    response: items.independent.canonicalAnswer,
    at: '2026-01-02T00:00:00.000Z',
    evidenceGroupId: 'check-group-2',
  });
  assert.equal(independent.mode, 'independent');

  await openSession(ctx, 'check-3', TARGET, 'check');
  const transfer = await attempt(ctx, {
    attemptId: 'check-attempt-3',
    sessionId: 'check-3',
    objectiveId: TARGET,
    itemId: items.transfer.item.id,
    answer: items.transfer.canonicalAnswer,
    response: items.transfer.canonicalAnswer,
    at: '2026-01-03T00:00:00.000Z',
    evidenceGroupId: 'check-group-3',
  });
  assert.equal(transfer.mode, 'transfer');
  assert.equal(transfer.mastery.state, 'demonstrated_independently');
  assert.equal(transfer.mastery.nextReviewAt, '2026-01-13T00:00:00.000Z');

  ctx.clock.now = '2026-01-08T00:00:00.000Z';
  await openSession(ctx, 'other-1', OTHER);
  const beforeDue = await attempt(ctx, {
    attemptId: 'other-attempt-1',
    sessionId: 'other-1',
    objectiveId: OTHER,
    generatedItemId: 'generated-other-1',
    answer: '4',
    response: '4',
    at: '2026-01-08T00:00:00.000Z',
  });
  assert.equal(beforeDue.nextItem.objectiveId, OTHER);
  assert.notEqual(beforeDue.nextItem.reasonType, 'retention_check');
  assert.equal(beforeDue.revisit, null);

  ctx.clock.now = '2026-01-14T00:00:00.000Z';
  await openSession(ctx, 'other-2', OTHER);
  const afterDue = await attempt(ctx, {
    attemptId: 'other-attempt-2',
    sessionId: 'other-2',
    objectiveId: OTHER,
    generatedItemId: 'generated-other-2',
    answer: '4',
    response: '4',
    at: '2026-01-14T00:00:00.000Z',
  });
  assert.equal(afterDue.nextItem.objectiveId, TARGET);
  assert.equal(afterDue.nextItem.reasonType, 'retention_check');
  assert.equal(afterDue.nextItem.question?.purpose, 'retention_check');
  assert.deepEqual(afterDue.revisit, {
    objectiveId: TARGET,
    nextReviewAt: '2026-01-13T00:00:00.000Z',
    due: true,
  });

  await openSession(ctx, 'retention-1', TARGET, 'check');
  const retention = await attempt(ctx, {
    attemptId: 'retention-attempt-1',
    sessionId: 'retention-1',
    objectiveId: TARGET,
    itemId: items.retention.item.id,
    answer: items.retention.canonicalAnswer,
    response: items.retention.canonicalAnswer,
    at: '2026-01-14T00:00:00.000Z',
    evidenceGroupId: 'retention-group',
  });
  assert.equal(retention.mode, 'retention');
  assert.equal(retention.mastery.state, 'demonstrated_independently');
  assert.equal(retention.mastery.nextReviewAt, '2026-01-29T00:00:00.000Z');
  assert.deepEqual(retention.revisit, {
    objectiveId: TARGET,
    nextReviewAt: '2026-01-29T00:00:00.000Z',
    due: false,
  });
});
