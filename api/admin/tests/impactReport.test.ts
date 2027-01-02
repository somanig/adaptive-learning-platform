import assert from 'node:assert/strict';
import test from 'node:test';
import type { LearnerMasteryRecord, LearnerSession, PracticeAttemptRecord } from '../../guardian/ports';
import { buildImpactReport, demonstratedInMonth } from '../impactReport';

// Made-up learner ids and answers only. No real child data appears here.
const NOW = new Date('2026-02-02T02:00:00.000Z');

function attempt(learnerId: string, at: string, correct: boolean, response = 'synthetic-answer'): PracticeAttemptRecord {
  return {
    id: `attempt-${learnerId}-${at}`,
    learnerId,
    sessionId: `session-${learnerId}`,
    itemId: 'item-1',
    generatedItemId: null,
    response,
    correct,
    timeMs: 8_000,
    hintsUsed: 0,
    misconceptionCode: null,
    practiceMethod: 'guided',
    at,
  };
}

function session(learnerId: string, startedAt: string): LearnerSession {
  return { id: `session-${learnerId}-${startedAt}`, learnerId, kind: 'practice', objectiveId: 'p1_number_bonds_10', startedAt, endedAt: null };
}

function mastery(learnerId: string, objectiveId: string, history: { state: string; changedAt: string }[]): LearnerMasteryRecord {
  return {
    learnerId,
    objectiveId,
    state: history[history.length - 1]?.state ?? 'not_assessed',
    evidenceCount: history.length,
    lastSeen: history[history.length - 1]?.changedAt ?? '2026-01-01T00:00:00.000Z',
    nextReviewAt: null,
    strength: 0.5,
    progressJson: JSON.stringify({ objectiveId, stateHistory: history.map((entry) => ({ ...entry, reason: 'synthetic', ruleVersion: 'v1', evidenceGroupIds: [] })) }),
  };
}

test('impact report: a month of use is counted per learner and in total', () => {
  const report = buildImpactReport('2026-01', [
    {
      learnerId: 'learner-a',
      attempts: [attempt('learner-a', '2026-01-05T02:00:00.000Z', true), attempt('learner-a', '2026-01-05T03:00:00.000Z', false)],
      sessions: [session('learner-a', '2026-01-05T02:00:00.000Z')],
      mastery: [],
    },
    {
      learnerId: 'learner-b',
      attempts: [attempt('learner-b', '2026-01-06T02:00:00.000Z', true)],
      sessions: [session('learner-b', '2026-01-06T02:00:00.000Z')],
      mastery: [],
    },
  ], NOW);

  assert.equal(report.monthKey, '2026-01');
  assert.equal(report.learners, 2);
  assert.equal(report.learnersActive, 2);
  assert.equal(report.questions, 3);
  assert.equal(report.correct, 2);
  assert.equal(report.sessions, 2);
  assert.equal(report.accuracyPercent, 66.7);
  assert.deepEqual(report.perLearner.map((entry) => entry.questions), [2, 1]);
  assert.deepEqual(report.perLearner.map((entry) => entry.days), [1, 1]);
});

test('impact report: gain is a demonstration inside the month, not before it', () => {
  const report = buildImpactReport('2026-01', [
    {
      learnerId: 'learner-a',
      attempts: [attempt('learner-a', '2026-01-10T02:00:00.000Z', true)],
      sessions: [],
      mastery: [
        mastery('learner-a', 'p1_number_bonds_10', [{ state: 'demonstrated_independently', changedAt: '2026-01-10T02:00:00.000Z' }]),
        mastery('learner-a', 'p1_add_sub_20', [{ state: 'demonstrated_independently', changedAt: '2025-11-20T02:00:00.000Z' }]),
      ],
    },
  ], NOW);

  assert.equal(report.objectivesDemonstrated, 1);
  assert.equal(report.learnersWithGain, 1);
  assert.equal(report.perLearner[0]?.objectivesDemonstrated, 1);
});

test('impact report: a learner who was already independent adds no gain', () => {
  const report = buildImpactReport('2026-01', [
    {
      learnerId: 'learner-a',
      attempts: [],
      sessions: [],
      mastery: [mastery('learner-a', 'p1_number_bonds_10', [{ state: 'demonstrated_independently', changedAt: '2025-12-01T02:00:00.000Z' }])],
    },
  ], NOW);

  assert.equal(report.objectivesDemonstrated, 0);
  assert.equal(report.learnersWithGain, 0);
  assert.equal(report.learnersActive, 0);
  assert.equal(report.accuracyPercent, null);
});

test('impact report: work outside the month is left out', () => {
  const report = buildImpactReport('2026-01', [
    {
      learnerId: 'learner-a',
      attempts: [
        attempt('learner-a', '2025-12-20T02:00:00.000Z', true),
        attempt('learner-a', '2026-02-02T02:00:00.000Z', true),
        attempt('learner-a', '2026-01-15T02:00:00.000Z', false),
      ],
      sessions: [session('learner-a', '2025-12-20T02:00:00.000Z')],
      mastery: [],
    },
  ], NOW);

  assert.equal(report.questions, 1);
  assert.equal(report.correct, 0);
  assert.equal(report.sessions, 0);
});

test('impact report: a broken history is not a gain and does not throw', () => {
  const record: LearnerMasteryRecord = {
    learnerId: 'learner-a',
    objectiveId: 'p1_number_bonds_10',
    state: 'demonstrated_independently',
    evidenceCount: 3,
    lastSeen: '2026-01-10T02:00:00.000Z',
    nextReviewAt: null,
    strength: 0.9,
    progressJson: 'not json',
  };

  assert.equal(demonstratedInMonth(record, '2025-12-31T16:00:00.000Z', '2026-01-31T16:00:00.000Z'), false);
});

test('impact report: days are counted in Singapore time', () => {
  const report = buildImpactReport('2026-01', [
    {
      learnerId: 'learner-a',
      attempts: [
        attempt('learner-a', '2026-01-05T15:00:00.000Z', true),
        attempt('learner-a', '2026-01-05T16:30:00.000Z', true),
      ],
      sessions: [],
      mastery: [],
    },
  ], NOW);

  assert.equal(report.perLearner[0]?.days, 2);
});

test('impact report: no name, address or answer text reaches the report', () => {
  const report = buildImpactReport('2026-01', [
    {
      learnerId: 'learner-a',
      attempts: [attempt('learner-a', '2026-01-05T02:00:00.000Z', true, 'my-answer-text')],
      sessions: [],
      mastery: [],
    },
  ], NOW);
  const text = JSON.stringify(report);

  assert.equal(text.includes('my-answer-text'), false);
  assert.equal(text.includes('@'), false);
  assert.equal(text.includes('learner-a'), true);
});

test('impact report: an empty month says so plainly', () => {
  const report = buildImpactReport('2026-01', [], NOW);

  assert.equal(report.learners, 0);
  assert.equal(report.questions, 0);
  assert.equal(report.accuracyPercent, null);
  assert.ok(report.lines[0]?.startsWith('Pilot impact, January 2026'));
  assert.ok(report.lines.includes('Questions answered: 0'));
});
