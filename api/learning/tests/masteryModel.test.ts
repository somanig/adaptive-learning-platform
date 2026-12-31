import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyProgress } from '../progress';
import { applyRevisitDecay, isRevisitDue, masteryStrength } from '../masteryModel';
import type { MasteryRecord } from '../ports';

function confirmedRecord(nextReviewAt: string): MasteryRecord {
  const progress = {
    ...createEmptyProgress('p1_number_bonds_10', '2026-01-01T00:00:00.000Z'),
    status: 'demonstrated_independently' as const, attempts: 3, evidenceScore: 0.91,
    hasHistoricalDemonstration: true, nextReviewDueAt: nextReviewAt,
  };
  return {
    learnerId: 'learner_a', objectiveId: 'p1_number_bonds_10', state: 'demonstrated_independently',
    evidenceCount: 3, lastSeen: progress.lastObservedAt, nextReviewAt,
    strength: masteryStrength(progress), progress,
  };
}

test('mastery model: empty progress starts neutral and low confidence', () => {
  const progress = createEmptyProgress('p1_number_bonds_10', '2026-01-01T00:00:00.000Z');
  assert.equal(progress.status, 'not_assessed');
  assert.equal(progress.attempts, 0);
  assert.equal(progress.confidence, 'low');
  assert.equal(progress.criteria.noUnresolvedContradiction, true);
  assert.equal(masteryStrength(progress), 0);
});

test('mastery model: strength stays inside 0..1 and reflects the evidence score', () => {
  const progress = createEmptyProgress('p1_number_bonds_10');
  assert.equal(masteryStrength({ ...progress, evidenceScore: 0.72 }), 0.72);
  assert.equal(masteryStrength({ ...progress, evidenceScore: 1.5 }), 1);
  assert.equal(masteryStrength({ ...progress, evidenceScore: -0.2 }), 0);
});

test('mastery model: revisit decay marks a due confirmed objective for revisit', () => {
  const record = confirmedRecord('2026-01-11T00:00:00.000Z');
  assert.equal(isRevisitDue(record, '2026-01-10T00:00:00.000Z'), false);
  assert.equal(isRevisitDue(record, '2026-01-11T00:00:00.000Z'), true);
  assert.equal(applyRevisitDecay(record, '2026-01-10T00:00:00.000Z').state, 'demonstrated_independently');
  const decayed = applyRevisitDecay(record, '2026-01-11T00:00:00.000Z');
  assert.equal(decayed.state, 'retention_check_due');
  assert.equal(decayed.progress.status, 'retention_check_due');
  assert.equal(decayed.nextReviewAt, '2026-01-11T00:00:00.000Z');
  assert.ok(decayed.progress.stateHistory.length >= 1);
});

test('mastery model: revisit is never due for an unconfirmed objective', () => {
  const record = confirmedRecord('2026-01-11T00:00:00.000Z');
  const practiceOnly: MasteryRecord = {
    ...record, state: 'approaching_independent', progress: { ...record.progress, status: 'approaching_independent' },
  };
  assert.equal(isRevisitDue(practiceOnly, '2026-02-01T00:00:00.000Z'), false);
  assert.equal(applyRevisitDecay(practiceOnly, '2026-02-01T00:00:00.000Z').state, 'approaching_independent');
});
