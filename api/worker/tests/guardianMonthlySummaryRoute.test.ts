import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { LearnerSession, PracticeAttemptRecord } from '../../guardian';
import { createTestApp, requestJson, seedGuardianLink, VALID_TOKEN } from './helpers';

// Made-up ids, made-up work. No real names, answers or learner data.
const SUMMARY_PATH = '/api/guardian/monthly-summary?learnerId=student-a&month=2027-01';

const SESSION_ID = 'session-topic-a';

const SESSION: LearnerSession = {
  id: SESSION_ID,
  learnerId: 'student-a',
  kind: 'practice',
  objectiveId: 'objective-a',
  startedAt: '2027-01-01T02:00:00.000Z',
  endedAt: null,
};

function attempt(id: string, correct: boolean, at: string): PracticeAttemptRecord {
  return {
    id,
    learnerId: 'student-a',
    sessionId: SESSION_ID,
    itemId: null,
    generatedItemId: null,
    response: '7',
    correct,
    timeMs: 1_000,
    hintsUsed: 0,
    misconceptionCode: null,
    practiceMethod: 'typed',
    at,
  };
}

describe('api worker guardian monthly summary route', () => {
  it('returns a summary for a linked child with consent', async () => {
    const { app, guardian, learnerRecords } = createTestApp({ subject: 'guardian-a' });
    await seedGuardianLink(guardian, 'guardian-a', 'student-a');
    await guardian.createConsent({
      id: 'consent-1',
      learnerId: 'student-a',
      guardianId: 'guardian-a',
      scope: 'analytics',
      version: '2026-01',
      grantedAt: '2027-01-01T00:00:00.000Z',
      withdrawnAt: null,
    });
    learnerRecords.seedSession(SESSION);
    for (let index = 0; index < 5; index += 1) {
      learnerRecords.seedPracticeAttempt(attempt(`a-${index}`, true, `2027-01-0${index + 1}T02:00:00.000Z`));
    }

    const response = await app.fetch(requestJson(SUMMARY_PATH, 'GET', VALID_TOKEN));
    assert.equal(response.status, 200);
    const body = await response.json() as {
      learnerId: string;
      monthKey: string;
      isEmpty: boolean;
      activity: { questions: number; correct: number; days: number };
      strengths: Array<{ title: string; word: string }>;
      nextGoals: Array<{ goal: string }>;
      summaryLine: string;
    };
    assert.equal(body.learnerId, 'student-a');
    assert.equal(body.monthKey, '2027-01');
    assert.equal(body.isEmpty, false);
    assert.equal(body.activity.questions, 5);
    assert.equal(body.activity.correct, 5);
    assert.equal(body.activity.days, 5);
    assert.equal(body.strengths.length, 1);
    assert.equal(body.strengths[0]?.word, 'Great progress');
    assert.match(body.nextGoals[0]?.goal ?? '', /^Keep .+ strong with 10 quick questions every two weeks\.$/);
    assert.match(body.summaryLine, /^In January 2027, 5 questions were saved across 5 days\./);
  });

  it('returns an empty month for a child with no work', async () => {
    const { app, guardian } = createTestApp({ subject: 'guardian-a' });
    await seedGuardianLink(guardian, 'guardian-a', 'student-a');
    await guardian.createConsent({
      id: 'consent-1',
      learnerId: 'student-a',
      guardianId: 'guardian-a',
      scope: 'analytics',
      version: '2026-01',
      grantedAt: '2027-01-01T00:00:00.000Z',
      withdrawnAt: null,
    });
    const response = await app.fetch(requestJson(SUMMARY_PATH, 'GET', VALID_TOKEN));
    assert.equal(response.status, 200);
    const body = await response.json() as { isEmpty: boolean; strengths: unknown[]; nextGoals: unknown[] };
    assert.equal(body.isEmpty, true);
    assert.deepEqual(body.strengths, []);
    assert.deepEqual(body.nextGoals, []);
  });

  it('refuses a guardian who is not linked to the child', async () => {
    const { app } = createTestApp({ subject: 'guardian-b' });
    const response = await app.fetch(requestJson(SUMMARY_PATH, 'GET', VALID_TOKEN));
    assert.equal(response.status, 403);
  });

  it('refuses a caller who is not a guardian', async () => {
    const { app } = createTestApp({ subject: 'student-a' });
    const response = await app.fetch(requestJson(SUMMARY_PATH, 'GET', VALID_TOKEN));
    assert.equal(response.status, 403);
  });

  it('refuses a month it cannot read', async () => {
    const { app, guardian } = createTestApp({ subject: 'guardian-a' });
    await seedGuardianLink(guardian, 'guardian-a', 'student-a');
    await guardian.createConsent({
      id: 'consent-1',
      learnerId: 'student-a',
      guardianId: 'guardian-a',
      scope: 'analytics',
      version: '2026-01',
      grantedAt: '2027-01-01T00:00:00.000Z',
      withdrawnAt: null,
    });
    const response = await app.fetch(
      requestJson('/api/guardian/monthly-summary?learnerId=student-a&month=2027-13', 'GET', VALID_TOKEN),
    );
    assert.equal(response.status, 400);
  });

  it('requires a sign-in', async () => {
    const { app } = createTestApp({ subject: 'guardian-a' });
    const response = await app.fetch(requestJson(SUMMARY_PATH, 'GET', null));
    assert.equal(response.status, 401);
  });
});
