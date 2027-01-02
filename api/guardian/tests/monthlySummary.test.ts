import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GuardianError } from '../errors';
import { MemoryGuardianStore, MemoryLearnerRecords } from '../memory';
import { buildMonthlySummary } from '../monthlySummary';
import type { MonthlyWorkSource } from '../monthlySummaryPorts';
import type {
  ConsentScope,
  LearnerMasteryRecord,
  LearnerSession,
  PracticeAttemptRecord,
} from '../ports';
import { CHILD_ID, CHILD_ID_TWO, GUARDIAN_ID, fixedClock, guardianActor, studentActor } from './helpers';

// Made-up ids and made-up work only. No real names, answers or learner data.
const JANUARY = '2027-01';
const SESSION_A = 'session-topic-a';
const SESSION_B = 'session-topic-b';
const SESSION_C = 'session-topic-c';
const TITLES: Readonly<Record<string, string>> = {
  'objective-a': 'Fractions of a whole',
  'objective-b': 'Place value to 10 000',
  'objective-c': 'Telling the time',
};

function session(id: string, objectiveId: string, startedAt: string, learnerId: string = CHILD_ID): LearnerSession {
  return { id, learnerId, kind: 'practice', objectiveId, startedAt, endedAt: null };
}

function attempt(
  id: string,
  sessionId: string,
  correct: boolean,
  at: string,
  learnerId: string = CHILD_ID,
): PracticeAttemptRecord {
  return {
    id,
    learnerId,
    sessionId,
    itemId: null,
    generatedItemId: 'generated-' + id,
    response: '42',
    correct,
    timeMs: 2_000,
    hintsUsed: 0,
    misconceptionCode: null,
    practiceMethod: 'typed',
    at,
  };
}

function mastery(objectiveId: string, state: string, learnerId: string = CHILD_ID): LearnerMasteryRecord {
  return {
    learnerId,
    objectiveId,
    state,
    evidenceCount: 6,
    lastSeen: '2027-01-20T02:00:00.000Z',
    nextReviewAt: null,
    strength: 0.5,
    progressJson: '{}',
  };
}

function sourceFor(records: MemoryLearnerRecords): MonthlyWorkSource {
  return {
    listPracticeAttempts: (learnerId) => records.listPracticeAttempts(learnerId),
    listMastery: (learnerId) => records.listMastery(learnerId),
    listSessions: (learnerId) => records.listSessions(learnerId),
    objectiveTitle: async (objectiveId) => TITLES[objectiveId] ?? null,
  };
}

async function seededStore(consent: ConsentScope | null = 'analytics'): Promise<MemoryGuardianStore> {
  const store = new MemoryGuardianStore();
  await store.createPendingLink({
    id: 'link-1',
    guardianId: null,
    learnerId: CHILD_ID,
    linkCode: 'ABC234',
    status: 'pending',
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
  });
  await store.activateLink('link-1', GUARDIAN_ID, '2027-01-01T00:01:00.000Z');
  if (consent) {
    await store.createConsent({
      id: 'consent-1',
      learnerId: CHILD_ID,
      guardianId: GUARDIAN_ID,
      scope: consent,
      version: '2026-01',
      grantedAt: '2027-01-01T00:02:00.000Z',
      withdrawnAt: null,
    });
  }
  return store;
}

function dayText(day: number): string {
  return String(day).padStart(2, '0');
}

describe('guardian monthly progress summary', () => {
  it('names strengths, gaps and next goals from the month work', async () => {
    const store = await seededStore();
    const records = new MemoryLearnerRecords();
    records.seedSession(session(SESSION_A, 'objective-a', '2027-01-05T02:00:00.000Z'));
    records.seedSession(session(SESSION_B, 'objective-b', '2027-01-05T03:00:00.000Z'));
    for (const day of [5, 9, 14, 21]) {
      for (let index = 0; index < 3; index += 1) {
        const at = `2027-01-${dayText(day)}T02:0${index}:00.000Z`;
        records.seedPracticeAttempt(attempt(`strong-${day}-${index}`, SESSION_A, true, at));
        records.seedPracticeAttempt(attempt(`weak-${day}-${index}`, SESSION_B, index === 0, at));
      }
    }
    records.seedMastery(mastery('objective-a', 'demonstrated_independently'));
    records.seedMastery(mastery('objective-b', 'developing_with_support'));

    const summary = await buildMonthlySummary(
      store,
      sourceFor(records),
      guardianActor,
      { learnerId: CHILD_ID, month: JANUARY },
      fixedClock,
    );

    assert.equal(summary.learnerId, CHILD_ID);
    assert.equal(summary.monthKey, JANUARY);
    assert.equal(summary.monthLabel, 'January 2027');
    assert.equal(summary.isEmpty, false);
    assert.deepEqual(summary.activity, { questions: 24, correct: 16, days: 4, sessions: 2 });
    assert.equal(summary.strengths[0]?.title, 'Fractions of a whole');
    assert.equal(summary.strengths[0]?.accuracyPercent, 100);
    assert.equal(summary.strengths[0]?.word, 'Great progress');
    assert.equal(summary.gaps[0]?.title, 'Place value to 10 000');
    assert.equal(summary.gaps[0]?.accuracyPercent, 33);
    assert.equal(summary.gaps[0]?.word, 'Practising');
    // Two topics were practised, so two goals, each built from real work.
    assert.equal(summary.nextGoals.length, 2);
    assert.match(
      summary.nextGoals[0]?.goal ?? '',
      /^Practise Place value to 10 000: aim for \d+ right out of 10 next month\.$/,
    );
    assert.ok(summary.nextGoals.some((goal) => /^Keep Fractions of a whole strong/.test(goal.goal)));
    assert.match(summary.summaryLine, /^In January 2027, 24 questions were saved across 4 days\./);
  });

  it('ignores work from other months and other children', async () => {
    const store = await seededStore();
    const records = new MemoryLearnerRecords();
    records.seedSession(session('session-in', 'objective-a', '2027-01-02T02:00:00.000Z'));
    records.seedSession(session('session-other', 'objective-b', '2027-01-10T02:00:00.000Z', CHILD_ID_TWO));
    records.seedPracticeAttempt(attempt('in-1', 'session-in', true, '2027-01-02T02:00:00.000Z'));
    records.seedPracticeAttempt(attempt('in-2', 'session-in', true, '2027-01-31T15:59:00.000Z'));
    records.seedPracticeAttempt(attempt('out-1', 'session-in', false, '2026-12-31T15:59:00.000Z'));
    records.seedPracticeAttempt(attempt('out-2', 'session-in', false, '2027-01-31T16:00:00.000Z'));
    records.seedPracticeAttempt(attempt('other-child', 'session-other', false, '2027-01-10T02:00:00.000Z', CHILD_ID_TWO));

    const summary = await buildMonthlySummary(
      store,
      sourceFor(records),
      guardianActor,
      { learnerId: CHILD_ID, month: JANUARY },
      fixedClock,
    );

    assert.equal(summary.activity.questions, 2);
    assert.equal(summary.activity.correct, 2);
    assert.equal(summary.activity.sessions, 1);
    assert.equal(summary.gaps.length, 0);
  });

  it('returns a friendly empty month instead of an empty screen', async () => {
    const store = await seededStore();
    const summary = await buildMonthlySummary(
      store,
      sourceFor(new MemoryLearnerRecords()),
      guardianActor,
      { learnerId: CHILD_ID, month: JANUARY },
      fixedClock,
    );

    assert.equal(summary.isEmpty, true);
    assert.deepEqual(summary.strengths, []);
    assert.deepEqual(summary.gaps, []);
    assert.deepEqual(summary.nextGoals, []);
    assert.equal(
      summary.summaryLine,
      'No questions were saved for January 2027 yet. A couple of short practice sessions will start the next plan.',
    );
  });

  it('counts an attempt with no known session in the totals but in no topic', async () => {
    const store = await seededStore();
    const records = new MemoryLearnerRecords();
    records.seedPracticeAttempt(attempt('orphan', 'session-missing', true, '2027-01-04T02:00:00.000Z'));
    const summary = await buildMonthlySummary(
      store,
      sourceFor(records),
      guardianActor,
      { learnerId: CHILD_ID, month: JANUARY },
      fixedClock,
    );
    assert.equal(summary.activity.questions, 1);
    assert.deepEqual(summary.strengths, []);
    assert.deepEqual(summary.gaps, []);
  });

  it('refuses a child the guardian is not linked to', async () => {
    const store = new MemoryGuardianStore();
    await assert.rejects(
      buildMonthlySummary(store, sourceFor(new MemoryLearnerRecords()), guardianActor, { learnerId: CHILD_ID }, fixedClock),
      (error: unknown) => error instanceof GuardianError && error.code === 'link_required',
    );
  });

  it('refuses a summary without a current progress consent', async () => {
    const store = await seededStore(null);
    await assert.rejects(
      buildMonthlySummary(store, sourceFor(new MemoryLearnerRecords()), guardianActor, { learnerId: CHILD_ID }, fixedClock),
      (error: unknown) => error instanceof GuardianError && error.code === 'consent_required',
    );
  });

  it('accepts the all-scope consent as well', async () => {
    const store = await seededStore('all');
    const summary = await buildMonthlySummary(
      store,
      sourceFor(new MemoryLearnerRecords()),
      guardianActor,
      { learnerId: CHILD_ID },
      fixedClock,
    );
    assert.equal(summary.isEmpty, true);
  });

  it('refuses a caller who is not a guardian', async () => {
    const store = await seededStore();
    await assert.rejects(
      buildMonthlySummary(store, sourceFor(new MemoryLearnerRecords()), studentActor, { learnerId: CHILD_ID }, fixedClock),
      (error: unknown) => error instanceof GuardianError && error.code === 'forbidden',
    );
  });

  it('refuses an unreadable month', async () => {
    const store = await seededStore();
    await assert.rejects(
      buildMonthlySummary(
        store,
        sourceFor(new MemoryLearnerRecords()),
        guardianActor,
        { learnerId: CHILD_ID, month: '2027-13' },
        fixedClock,
      ),
      (error: unknown) => error instanceof GuardianError && error.code === 'invalid_input',
    );
  });

  it('never puts a typed answer or a child name in the summary', async () => {
    const store = await seededStore();
    const records = new MemoryLearnerRecords();
    records.seedSession(session(SESSION_A, 'objective-a', '2027-01-02T02:00:00.000Z'));
    records.seedPracticeAttempt(attempt('answer-1', SESSION_A, true, '2027-01-02T02:00:00.000Z'));
    const summary = await buildMonthlySummary(
      store,
      sourceFor(records),
      guardianActor,
      { learnerId: CHILD_ID, month: JANUARY },
      fixedClock,
    );
    const serialized = JSON.stringify(summary);
    assert.equal(serialized.includes('"42"'), false);
    assert.equal(serialized.includes('response'), false);
    assert.equal(serialized.includes('Sample Learner'), false);
  });

  it('falls back to plain words when the curriculum has no title', async () => {
    const store = await seededStore();
    const records = new MemoryLearnerRecords();
    records.seedSession(session('session-unknown', 'objective-unknown', '2027-01-01T02:00:00.000Z'));
    for (let index = 0; index < 5; index += 1) {
      records.seedPracticeAttempt(
        attempt(`unknown-${index}`, 'session-unknown', true, `2027-01-${dayText(index + 1)}T02:00:00.000Z`),
      );
    }
    const summary = await buildMonthlySummary(
      store,
      sourceFor(records),
      guardianActor,
      { learnerId: CHILD_ID, month: JANUARY },
      fixedClock,
    );
    assert.equal(summary.strengths[0]?.title, 'Another topic from this month');
  });

  it('uses the mastery word when the child needs a revisit', async () => {
    const store = await seededStore();
    const records = new MemoryLearnerRecords();
    records.seedSession(session(SESSION_C, 'objective-c', '2027-01-01T02:00:00.000Z'));
    for (let index = 0; index < 4; index += 1) {
      records.seedPracticeAttempt(
        attempt(`revisit-${index}`, SESSION_C, index < 2, `2027-01-${dayText(index + 1)}T02:00:00.000Z`),
      );
    }
    records.seedMastery(mastery('objective-c', 'refresh_needed'));
    const summary = await buildMonthlySummary(
      store,
      sourceFor(records),
      guardianActor,
      { learnerId: CHILD_ID, month: JANUARY },
      fixedClock,
    );
    assert.equal(summary.gaps[0]?.word, 'Ready to revisit');
    assert.equal(summary.gaps[0]?.accuracyPercent, 50);
  });

  it('leaves a topic out of the ratings until it has enough questions', async () => {
    const store = await seededStore();
    const records = new MemoryLearnerRecords();
    records.seedSession(session(SESSION_A, 'objective-a', '2027-01-01T02:00:00.000Z'));
    for (let index = 0; index < 3; index += 1) {
      records.seedPracticeAttempt(
        attempt(`thin-${index}`, SESSION_A, true, `2027-01-${dayText(index + 1)}T02:00:00.000Z`),
      );
    }
    const summary = await buildMonthlySummary(
      store,
      sourceFor(records),
      guardianActor,
      { learnerId: CHILD_ID, month: JANUARY },
      fixedClock,
    );
    assert.equal(summary.activity.questions, 3);
    assert.deepEqual(summary.strengths, []);
    assert.equal(summary.isEmpty, false);
  });
});
