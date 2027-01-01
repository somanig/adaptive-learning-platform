import assert from 'node:assert/strict';
import test from 'node:test';
import type { ObjectiveProgressRecord } from '../../content/types/domain';
import { evaluateEvidenceCriteria } from '../progress';
import {
  updateObjectiveLearningState,
  type StateUpdateInput,
} from '../stateTransitions';
type StepExtra = Omit<
  Partial<StateUpdateInput>,
  'existing' | 'objectiveId' | 'mode' | 'correct' | 'evidenceGroupId'
>;
function step(
  existing: ObjectiveProgressRecord | undefined,
  objectiveId: string,
  mode: StateUpdateInput['mode'],
  correct: boolean,
  evidenceGroupId: string,
  extra: StepExtra = {},
): ObjectiveProgressRecord {
  return updateObjectiveLearningState({
    existing,
    objectiveId,
    mode,
    correct,
    hintsUsed: 0,
    evidenceGroupId,
    ...extra,
  });
}
test('slp: confidence stays low after one independent observation and rises only with consistent grouped evidence', () => {
  let p = step(undefined, 'p4_equiv_fractions', 'independent', true, 'confidence_single');
  assert.equal(p.confidence, 'low');
  p = step(p, 'p4_equiv_fractions', 'guided', true, 'confidence_guided');
  assert.equal(p.confidence, 'moderate');
});
test('slp: unresolved contradictory evidence prevents moderate or strong confidence', () => {
  let p = step(undefined, 'p5s_add_sub_fractions', 'guided', true, 'confidence_guided');
  p = step(p, 'p5s_add_sub_fractions', 'independent', true, 'confidence_independent_1');
  p = step(p, 'p5s_add_sub_fractions', 'independent', false, 'confidence_independent_2', {
    misconceptionCode: 'fraction_denominator_addition',
  });
  assert.equal(p.criteria.noUnresolvedContradiction, false);
  assert.equal(p.confidence, 'low');
});
test('slp: unrelated independent success does not clear a misconception hypothesis; explicit re-check can', () => {
  let p = step(undefined, 'p4_equiv_fractions', 'guided', false, 'misconception_observed', {
    misconceptionCode: 'fraction_denominator_addition',
  });
  assert.deepEqual(p.misconceptionTags, ['fraction_denominator_addition']);
  p = step(p, 'p4_equiv_fractions', 'independent', true, 'unrelated_independent_success');
  assert.deepEqual(p.misconceptionTags, ['fraction_denominator_addition']);
  assert.equal(p.criteria.noUnresolvedContradiction, false);
  p = step(p, 'p4_equiv_fractions', 'independent', true, 'targeted_misconception_recheck', {
    resolvesMisconceptionCodes: ['fraction_denominator_addition'],
  });
  assert.deepEqual(p.misconceptionTags, []);
  assert.equal(p.criteria.noUnresolvedContradiction, true);
});
test('slp: longitudinal misconception re-check journey keeps evidence types separate', () => {
  const misconception = 'fraction_denominator_addition';
  const id = 'p4_equiv_fractions';
  let p = step(undefined, id, 'guided', false, 'longitudinal_observation', {
    misconceptionCode: misconception,
  });
  assert.deepEqual(p.misconceptionTags, [misconception]);
  p = step(p, id, 'guided', true, 'longitudinal_supported_practice', {
    hintsUsed: 1,
    maxHintLevel: 1,
  });
  assert.deepEqual(p.misconceptionTags, [misconception]);
  assert.equal(p.independentTotal, 0);
  p = step(p, id, 'independent', true, 'longitudinal_independent_recheck', {
    resolvesMisconceptionCodes: [misconception],
  });
  assert.deepEqual(p.misconceptionTags, []);
  assert.equal(p.criteria.noUnresolvedContradiction, true);
  assert.equal(p.independentTotal, 1);
  p = step(p, id, 'transfer', true, 'longitudinal_transfer');
  assert.equal(p.transferTotal, 1);
  assert.equal(p.independentTotal, 1);
  p = step(p, id, 'retention', true, 'longitudinal_retention');
  assert.equal(p.retentionTotal, 1);
  assert.equal(p.transferTotal, 1);
  assert.equal(p.independentTotal, 1);
  assert.equal(p.distinctEvidenceGroups, 5);
  assert.equal(p.criteria.noUnresolvedContradiction, true);
});
test('slp: single correct diagnostic does not mark demonstrated_independently', () => {
  const p = step(undefined, 'p1_number_bonds_10', 'diagnostic', true, 'grp_diag_1');
  assert.notEqual(p.status, 'demonstrated_independently');
  assert.equal(p.status, 'evidence_gathering');
  assert.equal(p.guidedTotal, 0);
  assert.equal(p.guidedCorrect, 0);
  assert.equal(p.independentTotal, 0);
});
test('slp: repeated diagnostic observations remain provisional and do not count as guided practice', () => {
  let p = step(undefined, 'p1_number_bonds_10', 'diagnostic', true, 'grp_diag_a');
  p = step(p, 'p1_number_bonds_10', 'diagnostic', true, 'grp_diag_b');
  const criteria = evaluateEvidenceCriteria(p);
  assert.equal(p.status, 'evidence_gathering');
  assert.equal(p.guidedTotal, 0);
  assert.equal(p.guidedCorrect, 0);
  assert.equal(p.independentTotal, 0);
  assert.equal(criteria.coverageMet, false);
  assert.equal(criteria.varietyMet, false);
  assert.equal(p.confidence, 'low');
});
test('slp: diagnostic plus one independent response does not satisfy evidence variety', () => {
  let p = step(undefined, 'p1_number_bonds_10', 'diagnostic', true, 'grp_diag_only');
  p = step(p, 'p1_number_bonds_10', 'independent', true, 'grp_independent_only');
  const criteria = evaluateEvidenceCriteria(p);
  assert.equal(p.guidedTotal, 0);
  assert.equal(p.independentTotal, 1);
  assert.equal(criteria.varietyMet, false);
  assert.notEqual(p.status, 'demonstrated_independently');
});
test('slp: skip and invalid format never count as failure or inflate attempts', () => {
  const p1 = step(undefined, 'p1_number_bonds_10', 'guided', false, 'grp_skip', { isSkipped: true });
  assert.equal(p1.attempts, 0);
  assert.equal(p1.skippedCount, 1);
  assert.equal(p1.status, 'not_assessed');
  const p2 = step(p1, 'p1_number_bonds_10', 'independent', false, 'grp_inv', {
    isInvalidFormat: true,
  });
  assert.equal(p2.attempts, 0);
  assert.equal(p2.skippedCount, 1);
});
test('slp: unavailable evaluator leaves the existing learning profile unchanged', () => {
  const existing = step(undefined, 'p4_equiv_fractions', 'independent', true, 'unavailable_baseline');
  const before = structuredClone(existing);
  const after = step(existing, 'p4_equiv_fractions', 'independent', false, 'unavailable_attempt', {
    isUnavailable: true,
    misconceptionCode: 'unverified_error',
  });
  assert.deepEqual(after, before);
});
test('slp: hint-assisted independent and transfer responses remain supported evidence', () => {
  let p = step(undefined, 'p4_equiv_fractions', 'independent', true, 'hinted_independent', {
    hintsUsed: 1,
    maxHintLevel: 1,
  });
  assert.equal(p.independentTotal, 0);
  assert.equal(p.guidedTotal, 1);
  assert.notEqual(p.status, 'demonstrated_independently');
  p = step(p, 'p4_equiv_fractions', 'transfer', true, 'hinted_transfer', { maxHintLevel: 1 });
  assert.equal(p.transferTotal, 0);
  assert.equal(p.independentTotal, 0);
  assert.equal(p.guidedTotal, 2);
  assert.notEqual(p.status, 'demonstrated_independently');
});
test('slp: hint use records supported performance rather than independent', () => {
  const p = step(undefined, 'p4_equiv_fractions', 'guided', true, 'grp_guided_1', {
    hintsUsed: 2,
    maxHintLevel: 2,
  });
  assert.equal(p.status, 'developing_with_support');
  assert.equal(p.guidedCorrect, 1);
  assert.equal(p.independentCorrect, 0);
  assert.equal(p.hintsUsed, 2);
});
test('slp: correlated retries sharing evidenceGroupId do not inflate distinctEvidenceGroups', () => {
  let p = step(undefined, 'p4_equiv_fractions', 'independent', true, 'same_family_grp');
  p = step(p, 'p4_equiv_fractions', 'independent', true, 'same_family_grp');
  assert.equal(p.attempts, 2);
  assert.equal(p.distinctEvidenceGroups, 1);
  assert.equal(evaluateEvidenceCriteria(p).sufficientEvidence, false);
  assert.notEqual(p.status, 'demonstrated_independently');
});
test('slp: mixed independent evidence blocks demonstration until consistency is restored', () => {
  const id = 'p5s_add_sub_fractions';
  let p = step(undefined, id, 'guided', true, 'consistency_guided');
  p = step(p, id, 'independent', true, 'consistency_independent_1');
  p = step(p, id, 'independent', false, 'consistency_independent_2');
  p = step(p, id, 'transfer', true, 'consistency_transfer');
  assert.equal(evaluateEvidenceCriteria(p).consistencyMet, false);
  assert.notEqual(p.status, 'demonstrated_independently');
  p = step(p, id, 'independent', true, 'consistency_independent_3');
  assert.equal(evaluateEvidenceCriteria(p).consistencyMet, true);
  assert.equal(p.status, 'demonstrated_independently');
});
test('slp: supported practice does not revoke a prior independent demonstration', () => {
  const id = 'p5s_add_sub_fractions';
  let p = step(undefined, id, 'guided', true, 'preserve_guided');
  p = step(p, id, 'independent', true, 'preserve_independent');
  p = step(p, id, 'transfer', true, 'preserve_transfer');
  assert.equal(p.status, 'demonstrated_independently');
  const afterSupportedPractice = step(p, id, 'guided', false, 'preserve_guided_followup');
  assert.equal(afterSupportedPractice.status, 'demonstrated_independently');
  assert.equal(afterSupportedPractice.hasHistoricalDemonstration, true);
});
test('slp: varied independent + transfer reaches demonstrated_independently; failed retention preserves history', () => {
  const id = 'p5s_add_sub_fractions';
  let p = step(undefined, id, 'guided', true, 'grp_g1', { hintsUsed: 1, maxHintLevel: 1 });
  assert.equal(p.status, 'developing_with_support');
  p = step(p, id, 'independent', true, 'grp_i1');
  assert.equal(p.status, 'approaching_independent');
  p = step(p, id, 'transfer', true, 'grp_t1', { nowIso: '2026-01-01T00:00:00.000Z' });
  assert.equal(p.status, 'demonstrated_independently');
  assert.equal(p.hasHistoricalDemonstration, true);
  assert.equal(p.nextReviewDueAt, '2026-01-11T00:00:00.000Z');
  const historyLenBefore = p.stateHistory.length;
  const afterMiss = step(p, id, 'retention', false, 'grp_r1');
  assert.equal(afterMiss.status, 'retention_check_due');
  assert.equal(afterMiss.hasHistoricalDemonstration, true);
  assert.ok(afterMiss.stateHistory.length > historyLenBefore);
});
test('practice method provenance is retained and deduplicated without changing mastery rules', () => {
  const methods = [
    'visual', 'guided', 'independent', 'error-detective',
    'puzzle', 'real-world', 'two-ways', 'mastery',
  ] as const;
  let progress: ObjectiveProgressRecord | undefined;
  methods.forEach((practiceMethod, index) => {
    progress = step(
      progress,
      'p4_equiv_fractions',
      'guided',
      index % 2 === 0,
      'method_group_' + index,
      { practiceMethod },
    );
  });
  assert.deepEqual(progress?.practiceMethodsUsed, [...methods]);
  const repeated = step(progress, 'p4_equiv_fractions', 'guided', true, 'method_group_repeat', {
    practiceMethod: 'visual',
  });
  assert.deepEqual(repeated.practiceMethodsUsed, [...methods]);
  assert.equal(repeated.status, progress?.status);
});

test('slp: hint usage (including maxHintLevel=1 on p6s_alg_i1) demotes attempt from independent mastery', () => {
  const demotedByLevel = step(undefined, 'p6s_algebra_intro', 'independent', true, 'grp_alg_hint_l1', {
    maxHintLevel: 1,
  });
  assert.equal(demotedByLevel.independentCorrect, 0);
  assert.equal(demotedByLevel.independentTotal, 0);
  assert.equal(demotedByLevel.guidedCorrect, 1);
  assert.notEqual(demotedByLevel.status, 'demonstrated_independently');
  const demotedByCount = step(undefined, 'p6s_algebra_intro', 'independent', true, 'grp_alg_hint_l3', {
    hintsUsed: 1,
    maxHintLevel: 3,
  });
  assert.equal(demotedByCount.independentCorrect, 0);
  assert.equal(demotedByCount.status, 'developing_with_support');
  const skipped = step(demotedByCount, 'p6s_algebra_intro', 'independent', false, 'grp_alg_skip', {
    isSkipped: true,
  });
  assert.equal(skipped.skippedCount, 1);
  assert.equal(skipped.attempts, demotedByCount.attempts);
  assert.equal(skipped.status, demotedByCount.status);
});
