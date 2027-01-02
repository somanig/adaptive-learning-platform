import assert from 'node:assert/strict';
import test from 'node:test';
import { ContentRepository } from '../../content';
import type { MasteryRecord } from '../../learning';
import type { PracticeAttempt, PracticeStore } from '../../practice';
import { createTestApp, requestJson, VALID_TOKEN, type TestApp } from './helpers';

// Made-up learner and objective data only. No real child data appears here.
const NOW = new Date('2026-12-31T04:00:00.000Z');
const YESTERDAY = '2026-12-30T02:00:00.000Z';
const TODAY = '2026-12-31T02:00:00.000Z';

function masteryRecord(
  learnerId: string,
  objectiveId: string,
  overrides: Partial<MasteryRecord> = {},
): MasteryRecord {
  const strength = overrides.strength ?? 0.4;
  return {
    learnerId,
    objectiveId,
    state: 'in_progress',
    evidenceCount: 4,
    lastSeen: '2026-12-20T02:00:00.000Z',
    nextReviewAt: null,
    strength,
    progress: {
      objectiveId,
      status: 'in_progress',
      attempts: 4,
      distinctEvidenceGroups: 2,
      guidedCorrect: 2,
      guidedTotal: 3,
      independentCorrect: 1,
      independentTotal: 1,
      transferCorrect: 0,
      transferTotal: 0,
      retentionCorrect: 0,
      retentionTotal: 0,
      skippedCount: 0,
      hintsUsed: 0,
      maxHintLevelUsed: 0,
      confidence: 'moderate',
      misconceptionTags: [],
      criteria: {
        sufficientEvidence: false,
        independenceMet: false,
        varietyMet: false,
        coverageMet: false,
        consistencyMet: false,
        transferMet: false,
        noUnresolvedContradiction: true,
      },
      evidenceGroupIds: ['group-1'],
      hasHistoricalDemonstration: false,
      lastObservedAt: '2026-12-20T02:00:00.000Z',
      stateHistory: [],
      updatedAt: '2026-12-20T02:00:00.000Z',
    },
    ...overrides,
  };
}

function attempt(id: string, at: string, learnerId = 'student-a'): PracticeAttempt {
  return {
    id,
    sessionId: `session-${id}`,
    learnerId,
    itemId: null,
    generatedItemId: null,
    response: '7',
    correct: true,
    outcome: 'correct',
    timeMs: 4_000,
    hintsUsed: 0,
    misconceptionCode: null,
    at,
  };
}

async function seedAnswered(
  practice: PracticeStore,
  learnerId: string,
  at: string,
  count: number,
): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await practice.createAttemptIfAbsent(attempt(`${learnerId}-${at}-${index}`, at, learnerId));
  }
}

function appWithNow(subject = 'student-a'): TestApp {
  return createTestApp({ subject, overrides: { now: () => NOW } });
}

async function seedOneFocus(app: TestApp, learnerId = 'student-a'): Promise<string> {
  const objectiveId = objectiveIds(app)[0] as string;
  await app.learning.saveMastery(masteryRecord(learnerId, objectiveId));
  return objectiveId;
}

function objectiveIds(app: TestApp, count = 3): string[] {
  const content = new ContentRepository(app.deps.contentStore);
  return content.getCurriculum().slice(0, count).map((objective) => objective.id);
}

test('returns a short daily task for the signed-in child', async () => {
  const app = appWithNow();
  for (const objectiveId of objectiveIds(app)) {
    await app.learning.saveMastery(masteryRecord('student-a', objectiveId));
  }
  const response = await app.app.fetch(requestJson('/api/me/daily', 'GET', VALID_TOKEN));
  assert.equal(response.status, 200);
  const body = await response.json() as {
    date: string;
    targetQuestions: number;
    focuses: { objectiveId: string; title: string; reason: string }[];
    answeredToday: number;
    completedToday: boolean;
    streakDays: number;
    badges: { id: string; earned: boolean }[];
  };
  assert.equal(body.date, '2026-12-31');
  assert.equal(body.focuses.length, 3);
  assert.equal(body.targetQuestions, 9);
  assert.ok(body.focuses.every((focus) => focus.title.length > 0));
  assert.ok(body.focuses.every((focus) => focus.title !== focus.objectiveId));
  assert.equal(body.answeredToday, 0);
  assert.equal(body.completedToday, false);
  assert.equal(body.streakDays, 0);
  assert.equal(body.badges.filter((badge) => badge.earned).length, 0);
});

test('keeps a two day streak when the child finished the task two days running', async () => {
  const app = appWithNow();
  await seedOneFocus(app);
  await seedAnswered(app.practice, 'student-a', YESTERDAY, 3);
  await seedAnswered(app.practice, 'student-a', TODAY, 3);
  const response = await app.app.fetch(requestJson('/api/me/daily', 'GET', VALID_TOKEN));
  const body = await response.json() as {
    targetQuestions: number;
    answeredToday: number;
    completedToday: boolean;
    streakDays: number;
    badges: { id: string; earned: boolean; earnedOn: string | null }[];
  };
  assert.equal(body.targetQuestions, 3);
  assert.equal(body.answeredToday, 3);
  assert.equal(body.completedToday, true);
  assert.equal(body.streakDays, 2);
  const first = body.badges.find((badge) => badge.id === 'first-daily-task');
  assert.equal(first?.earned, true);
  assert.equal(first?.earnedOn, '2026-12-30');
});

test('shows the task as unfinished when only part of it is answered', async () => {
  const app = appWithNow();
  await seedOneFocus(app);
  await seedAnswered(app.practice, 'student-a', TODAY, 2);
  const response = await app.app.fetch(requestJson('/api/me/daily', 'GET', VALID_TOKEN));
  const body = await response.json() as { answeredToday: number; completedToday: boolean; streakDays: number };
  assert.equal(body.answeredToday, 2);
  assert.equal(body.completedToday, false);
  assert.equal(body.streakDays, 0);
});

test('counts only the signed-in child answers, never another child progress', async () => {
  const app = appWithNow();
  await seedOneFocus(app);
  await seedAnswered(app.practice, 'student-b', TODAY, 5);
  const response = await app.app.fetch(requestJson('/api/me/daily', 'GET', VALID_TOKEN));
  const body = await response.json() as { answeredToday: number; streakDays: number };
  assert.equal(body.answeredToday, 0);
  assert.equal(body.streakDays, 0);
});

test('gives a learner with no evidence yet a starter task from their level', async () => {
  const app = appWithNow();
  app.guardian.seedLearnerProfile({
    learnerId: 'student-a',
    persona: 'student',
    fullName: null,
    age: null,
    primaryLevel: 4,
    mathsPathway: null,
    createdAt: null,
    updatedAt: null,
  });
  const response = await app.app.fetch(requestJson('/api/me/daily', 'GET', VALID_TOKEN));
  const body = await response.json() as {
    targetQuestions: number;
    focuses: { objectiveId: string; reason: string; title: string }[];
  };
  assert.equal(body.focuses.length, 3);
  assert.equal(body.targetQuestions, 9);
  assert.ok(body.focuses.every((focus) => focus.reason === 'first_steps'));
  assert.ok(body.focuses.every((focus) => focus.objectiveId.startsWith('p4')));
  assert.ok(body.focuses.every((focus) => focus.title.length > 0));
});

test('returns an empty task when there is neither evidence nor a level', async () => {
  const app = appWithNow();
  const response = await app.app.fetch(requestJson('/api/me/daily', 'GET', VALID_TOKEN));
  const body = await response.json() as { targetQuestions: number; focuses: unknown[] };
  assert.equal(body.targetQuestions, 0);
  assert.deepEqual(body.focuses, []);
});

test('refuses a guardian and an admin: the daily task is for the child only', async () => {
  for (const subject of ['guardian-a', 'admin-a']) {
    const app = appWithNow(subject);
    const response = await app.app.fetch(requestJson('/api/me/daily', 'GET', VALID_TOKEN));
    assert.equal(response.status, 403, `${subject} must be refused`);
  }
});

test('refuses a request without a sign-in token', async () => {
  const app = appWithNow();
  const response = await app.app.fetch(requestJson('/api/me/daily', 'GET', null));
  assert.equal(response.status, 401);
});

test('never uses a ranking, ability or score word in the reply', async () => {
  const app = appWithNow();
  await seedOneFocus(app);
  await seedAnswered(app.practice, 'student-a', TODAY, 3);
  const response = await app.app.fetch(requestJson('/api/me/daily', 'GET', VALID_TOKEN));
  const text = (await response.text()).toLowerCase();
  for (const banned of ['weak', 'slow', 'behind', 'rank', 'score', 'ability', 'top of']) {
    assert.equal(text.includes(banned), false, `the reply must not contain "${banned}"`);
  }
});
