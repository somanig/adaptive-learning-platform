import assert from 'node:assert/strict';
import test from 'node:test';
import { CURRICULUM_OBJECTIVES } from '../../../content/data/curriculum';
import { MemoryContentStore } from '../../../content/memory';
import type { ContentItem } from '../../../content/ports';
import { defaultAnswerChecker } from '../../../practice/answerChecker';
import { MemoryPracticeStore } from '../../../practice/memory';
import { startSession } from '../../../practice/sessions';
import { DEFAULT_ADAPTIVE_CONFIG } from '../../config';
import { LearningEngine } from '../../engine';
import { MemoryAttemptsReader, MemoryMasteryStore, MemoryQuestionChooser } from '../../memory';
import { makeQuestion } from '../../tests/helpers';
import { getCheckSessionQuestion, submitAttempt, type LearningWireDeps } from '../index';
import { seedReleasedBankItem } from './contentFixtures';

const LEARNER = 'learner-sample';
const OBJECTIVE = 'objective-synthetic-1';
const CHECK_ITEM = 'check-item-1';
const NOW = '2026-01-15T00:00:00.000Z';

function firstP1CoreObjective() {
  const objective = CURRICULUM_OBJECTIVES
    .filter((entry) => entry.level === 'P1' && entry.pathway === 'Core')
    .sort((left, right) => left.code.localeCompare(right.code))[0];
  assert.ok(objective);
  return objective;
}

const NUMERIC_QUESTION = { text: '2 + 2', answer: '4', format: 'numeric' as const };

async function setup() {
  const contentStore = new MemoryContentStore();
  const released = await seedReleasedBankItem(contentStore, CHECK_ITEM, OBJECTIVE);
  const practiceStore = new MemoryPracticeStore();
  const reader = new MemoryAttemptsReader();
  const masteryStore = new MemoryMasteryStore();
  const expected = firstP1CoreObjective();
  const chooser = new MemoryQuestionChooser([
    makeQuestion({
      questionId: 'question-next-1',
      objectiveId: expected.id,
      purpose: 'guided_practice',
      level: 'P1',
      pathway: 'Core',
    }),
  ]);
  const engine = new LearningEngine(
    reader,
    masteryStore,
    chooser,
    DEFAULT_ADAPTIVE_CONFIG,
    () => new Date(NOW),
  );
  const deps: LearningWireDeps = {
    practiceStore,
    answerChecker: defaultAnswerChecker,
    contentStore,
    engine,
    clock: () => new Date(NOW),
  };
  return { contentStore, practiceStore, masteryStore, engine, deps, released, expected };
}

async function startPractice(
  store: MemoryPracticeStore,
  id: string,
  objectiveId: string,
  kind: 'practice' | 'check' = 'practice',
) {
  await startSession(store, {
    id,
    learnerId: LEARNER,
    kind,
    objectiveId,
    startedAt: '2026-01-01T00:00:00.000Z',
  });
}

async function confirmWithReleasedChecks(
  ctx: Awaited<ReturnType<typeof setup>>,
) {
  const modes = ['guided', 'independent', 'transfer'] as const;
  const dates = [
    '2026-01-01T00:00:00.000Z',
    '2026-01-02T00:00:00.000Z',
    '2026-01-03T00:00:00.000Z',
  ];
  let last: Awaited<ReturnType<typeof submitAttempt>> | null = null;
  for (let index = 0; index < 3; index += 1) {
    const sessionId = 'session-check-' + (index + 1);
    await startPractice(ctx.practiceStore, sessionId, OBJECTIVE, 'check');
    last = await submitAttempt(ctx.deps, {
      attemptId: 'attempt-check-' + (index + 1),
      sessionId,
      learnerId: LEARNER,
      itemId: CHECK_ITEM,
      objectiveId: OBJECTIVE,
      question: NUMERIC_QUESTION,
      response: '4',
      hintsUsed: 0,
      at: dates[index],
      grade: 'P1',
      pathway: 'Core',
      mode: modes[index],
      evidenceGroupId: 'group-' + (index + 1),
    });
  }
  assert.ok(last);
  return last;
}

test('attempt updates mastery once', async () => {
  const ctx = await setup();
  await startPractice(ctx.practiceStore, 'session-practice-1', OBJECTIVE);
  const result = await submitAttempt(ctx.deps, {
    attemptId: 'attempt-practice-1',
    sessionId: 'session-practice-1',
    learnerId: LEARNER,
    itemId: CHECK_ITEM,
    objectiveId: OBJECTIVE,
    question: NUMERIC_QUESTION,
    response: '4',
    hintsUsed: 0,
    at: '2026-01-10T00:00:00.000Z',
    grade: 'P1',
    pathway: 'Core',
  });

  assert.equal(result.duplicate, false);
  assert.equal(result.outcome, 'correct');
  assert.equal(result.mastery.evidenceCount, 1);
  assert.equal(result.mastery.progress.attempts, 1);
  assert.notEqual(result.mastery.state, 'not_assessed');
  assert.equal(result.nextItem.objectiveId, ctx.expected.id);
  assert.equal(result.nextItem.question?.questionId, 'question-next-1');
  const saved = await ctx.engine.getMastery(LEARNER, LEARNER, OBJECTIVE);
  assert.equal(saved?.evidenceCount, 1);
});

test('generated answer never confirms mastery', async () => {
  const ctx = await setup();
  const modes = ['guided', 'independent', 'transfer'] as const;
  for (let index = 0; index < 3; index += 1) {
    const sessionId = 'session-generated-' + (index + 1);
    await startPractice(ctx.practiceStore, sessionId, 'objective-generated-1');
    const result = await submitAttempt(ctx.deps, {
      attemptId: 'attempt-generated-' + (index + 1),
      sessionId,
      learnerId: LEARNER,
      generatedItemId: 'generated-item-' + (index + 1),
      objectiveId: 'objective-generated-1',
      question: NUMERIC_QUESTION,
      response: '4',
      hintsUsed: 0,
      at: '2026-01-0' + (index + 1) + 'T00:00:00.000Z',
      grade: 'P1',
      pathway: 'Core',
      mode: modes[index],
      evidenceGroupId: 'generated-group-' + (index + 1),
    });
    assert.equal(result.mastery.state === 'demonstrated_independently', false);
    assert.equal(result.mastery.nextReviewAt, null);
    assert.equal(result.revisit, null);
  }
  const mastery = await ctx.masteryStore.getMastery(LEARNER, 'objective-generated-1');
  assert.equal(mastery?.evidenceCount, 3);
  assert.equal(mastery?.progress.hasHistoricalDemonstration, false);

  await startPractice(ctx.practiceStore, 'session-generated-check', 'objective-generated-1', 'check');
  await assert.rejects(
    submitAttempt(ctx.deps, {
      attemptId: 'attempt-generated-check',
      sessionId: 'session-generated-check',
      learnerId: LEARNER,
      generatedItemId: 'generated-item-check',
      objectiveId: 'objective-generated-1',
      question: NUMERIC_QUESTION,
      response: '4',
      at: '2026-01-05T00:00:00.000Z',
      grade: 'P1',
      pathway: 'Core',
    }),
    /Check sessions use released bank items only/,
  );
});

test('released check answer can confirm mastery', async () => {
  const ctx = await setup();
  const last = await confirmWithReleasedChecks(ctx);
  assert.equal(last.mastery.state, 'demonstrated_independently');
  assert.equal(last.mastery.progress.hasHistoricalDemonstration, true);

  const draft: ContentItem = {
    id: 'check-item-draft',
    objectiveId: OBJECTIVE,
    source: 'bank',
    difficulty: 3,
    stem: 'Synthetic draft stem.',
    format: 'numeric_input',
    status: 'draft',
    version: 1,
  };
  await ctx.contentStore.putItem(draft);
  const refused = await getCheckSessionQuestion(ctx.contentStore, draft.id);
  assert.equal(refused.ok, false);
  assert.match(refused.error ?? '', /released bank items/);

  await startPractice(ctx.practiceStore, 'session-draft-check', OBJECTIVE, 'check');
  await assert.rejects(
    submitAttempt(ctx.deps, {
      attemptId: 'attempt-draft-check',
      sessionId: 'session-draft-check',
      learnerId: LEARNER,
      itemId: draft.id,
      objectiveId: OBJECTIVE,
      question: NUMERIC_QUESTION,
      response: '4',
      at: '2026-01-04T00:00:00.000Z',
      grade: 'P1',
      pathway: 'Core',
    }),
    /released bank items/,
  );
});

test('revisit date set', async () => {
  const ctx = await setup();
  const last = await confirmWithReleasedChecks(ctx);
  assert.equal(last.mastery.nextReviewAt, '2026-01-13T00:00:00.000Z');
  assert.ok(last.revisit);
  assert.equal(last.revisit.nextReviewAt, last.mastery.nextReviewAt);
  assert.equal(last.revisit.objectiveId, OBJECTIVE);
  assert.equal(last.revisit.due, true);
  assert.equal(last.mastery.progress.nextReviewDueAt, '2026-01-13T00:00:00.000Z');

  const viewed = await ctx.engine.getMastery(LEARNER, LEARNER, OBJECTIVE);
  assert.equal(viewed?.state, 'retention_check_due');
});

test('duplicate attempt does not double count', async () => {
  const ctx = await setup();
  await startPractice(ctx.practiceStore, 'session-duplicate', OBJECTIVE);
  const input = {
    attemptId: 'attempt-duplicate',
    sessionId: 'session-duplicate',
    learnerId: LEARNER,
    itemId: CHECK_ITEM,
    objectiveId: OBJECTIVE,
    question: NUMERIC_QUESTION,
    response: '4',
    hintsUsed: 0,
    at: '2026-01-10T00:00:00.000Z',
    grade: 'P1' as const,
    pathway: 'Core' as const,
  };
  const first = await submitAttempt(ctx.deps, input);
  const second = await submitAttempt(ctx.deps, input);
  assert.equal(first.duplicate, false);
  assert.equal(second.duplicate, true);
  assert.equal(second.mastery.evidenceCount, 1);
  assert.equal(second.mastery.progress.attempts, 1);
  assert.equal((await ctx.practiceStore.listAttemptsByLearner(LEARNER)).length, 1);
  const records = await ctx.masteryStore.listMasteryByLearner(LEARNER);
  assert.equal(records.length, 1);
  assert.equal(records[0]?.evidenceCount, 1);
});
