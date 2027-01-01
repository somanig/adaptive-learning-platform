import assert from 'node:assert/strict';
import test from 'node:test';
import { countCorrectAttempts, evaluateStepRule, type PathwayEvidence } from '../pathwayEvidence';
import type { PathwayEvidenceRule } from '../pathwayPlan';
import { makeAttempt } from './helpers';

const NOW = '2026-02-01T09:00:00.000Z';

function evidence(attempts: PathwayEvidence['attempts'] = []): PathwayEvidence {
  return { attempts, mastery: [], nowIso: NOW };
}

const practiseRule: PathwayEvidenceRule = {
  kind: 'practice_volume',
  objectiveId: 'obj_fractions',
  requiredCorrect: 3,
};
const confirmRule: PathwayEvidenceRule = {
  kind: 'confirm_mastery',
  objectiveId: 'obj_fractions',
};
const retentionRule: PathwayEvidenceRule = {
  kind: 'retention',
  objectiveId: 'obj_fractions',
  dueAt: '2026-01-25T09:00:00.000Z',
};

function correctPractice(count: number, at = NOW): PathwayEvidence['attempts'] {
  return Array.from({ length: count }, (_value, index) =>
    makeAttempt({
      attemptId: `practice_${index}`,
      objectiveId: 'obj_fractions',
      sessionKind: 'practice',
      itemSource: 'generated',
      itemReleased: false,
      correct: true,
      at,
    }),
  );
}

function releasedCheck(attemptId: string, at = NOW, overrides: { itemReleased?: boolean } = {}) {
  return makeAttempt({
    attemptId,
    objectiveId: 'obj_fractions',
    sessionKind: 'check',
    itemSource: 'bank',
    itemReleased: overrides.itemReleased ?? true,
    correct: true,
    at,
  });
}

test('evidence: a practise step needs the asked number of correct answers', () => {
  assert.equal(evaluateStepRule(practiseRule, evidence(correctPractice(2))).met, false);
  assert.equal(evaluateStepRule(practiseRule, evidence(correctPractice(3))).met, true);
  assert.equal(
    evaluateStepRule(practiseRule, evidence(correctPractice(2))).reason,
    '2 of 3 correct answers saved for this objective.',
  );
});

test('evidence: a wrong or skipped answer does not count towards a practise step', () => {
  const attempts = [
    ...correctPractice(2),
    makeAttempt({ attemptId: 'wrong_1', objectiveId: 'obj_fractions', correct: false, at: NOW }),
    makeAttempt({
      attemptId: 'skip_1',
      objectiveId: 'obj_fractions',
      correct: true,
      skipped: true,
      at: NOW,
    }),
  ];

  assert.equal(countCorrectAttempts(attempts, 'obj_fractions'), 2);
  assert.equal(evaluateStepRule(practiseRule, evidence(attempts)).met, false);
});

test('evidence: an unreadable or unavailable answer does not count', () => {
  const attempts = [
    ...correctPractice(1),
    makeAttempt({
      attemptId: 'format_1',
      objectiveId: 'obj_fractions',
      correct: true,
      isInvalidFormat: true,
      at: NOW,
    }),
    makeAttempt({
      attemptId: 'gone_1',
      objectiveId: 'obj_fractions',
      correct: true,
      isUnavailable: true,
      at: NOW,
    }),
  ];

  assert.equal(countCorrectAttempts(attempts, 'obj_fractions'), 1);
  assert.equal(evaluateStepRule(practiseRule, evidence(attempts)).met, false);
});

test('evidence: practice answers on another objective never count', () => {
  const attempts = correctPractice(3).map((attempt) => ({
    ...attempt,
    objectiveId: 'obj_ratio',
  }));

  assert.equal(evaluateStepRule(practiseRule, evidence(attempts)).met, false);
});

test('evidence: a practise answer cannot finish a confirm step', () => {
  const attempts = correctPractice(6);

  assert.equal(evaluateStepRule(confirmRule, evidence(attempts)).met, false);
  assert.equal(
    evaluateStepRule(confirmRule, evidence(attempts)).reason,
    'This step needs a correct answer in a check session on a released bank question.',
  );
});

test('evidence: a generated question in a check session cannot finish a confirm step', () => {
  const attempts = [
    makeAttempt({
      attemptId: 'check_generated',
      objectiveId: 'obj_fractions',
      sessionKind: 'check',
      itemSource: 'generated',
      itemReleased: false,
      correct: true,
      at: NOW,
    }),
  ];

  assert.equal(evaluateStepRule(confirmRule, evidence(attempts)).met, false);
});

test('evidence: an unreleased bank question cannot finish a confirm step', () => {
  const attempts = [releasedCheck('check_unreleased', NOW, { itemReleased: false })];

  assert.equal(evaluateStepRule(confirmRule, evidence(attempts)).met, false);
});

test('evidence: a released bank check finishes a confirm step', () => {
  const verdict = evaluateStepRule(confirmRule, evidence([releasedCheck('check_1')]));

  assert.equal(verdict.met, true);
  assert.equal(verdict.reason, 'A released bank check answered for this objective.');
});

test('evidence: a retention step needs a released bank check after the revisit date', () => {
  const before = evidence([releasedCheck('check_before', '2026-01-20T09:00:00.000Z')]);
  const after = evidence([releasedCheck('check_after', '2026-01-26T09:00:00.000Z')]);

  assert.equal(evaluateStepRule(retentionRule, before).met, false);
  assert.equal(evaluateStepRule(retentionRule, after).met, true);
});

test('evidence: a retention step ignores practice answers after the revisit date', () => {
  const attempts = correctPractice(3, '2026-01-27T09:00:00.000Z');

  assert.equal(evaluateStepRule(retentionRule, evidence(attempts)).met, false);
});

test('evidence: a retention step refuses an unreadable revisit date', () => {
  const rule: PathwayEvidenceRule = {
    kind: 'retention',
    objectiveId: 'obj_fractions',
    dueAt: 'not-a-date',
  };

  assert.equal(evaluateStepRule(rule, evidence([releasedCheck('check_1')])).met, false);
});

test('evidence: every unmet step explains what is missing', () => {
  for (const rule of [practiseRule, confirmRule, retentionRule]) {
    const verdict = evaluateStepRule(rule, evidence());
    assert.equal(verdict.met, false);
    assert.ok(verdict.reason.length > 10, `no reason for ${rule.kind}`);
  }
});
