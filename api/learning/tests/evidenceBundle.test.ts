import assert from 'node:assert/strict';
import test from 'node:test';
import { build6LayerEvidenceBundle } from '../evidence';
import { toEvidencePracticeItemShell } from '../questionSelection';
import { makeQuestion } from './helpers';

test('evidence bundle preserves full delivery provenance across all six layers', () => {
  const delivered = makeQuestion({
    questionId: 'q_independent_1', legacyItemId: 'item_independent_1', taskVersionId: 'tv_independent_1',
    variantFamilyId: 'vf_family_1', objectiveId: 'p1_number_bonds_10', purpose: 'independent_check',
    deliveredAt: '2026-01-01T00:00:00.000Z',
  });
  const item = toEvidencePracticeItemShell(delivered, 'qbank-server-eval-v1');
  const bundle = build6LayerEvidenceBundle({
    sessionId: 'sess_prov_1', idempotencyKey: 'idem_prov_1', objectiveId: delivered.objectiveId,
    item, deliveredQuestion: delivered, mode: 'independent', rawInput: '2', outcome: 'correct',
    score: 1, normalizedValue: '2', feedback: 'Correct.', isSkipped: false, isInvalidFormat: false,
    hintsUsed: 0, hintLevelUsed: 0, retries: 2, practiceMethod: 'two-ways', deliveredAt: delivered.deliveredAt,
    evaluatorVersion: 'qbank-server-eval-v1', misconceptionCode: '', ruleVersion: 'slp-ws02-v0.7-qualitative',
  });
  assert.equal(bundle.response.questionId, delivered.questionId);
  assert.equal(bundle.response.questionVersion, delivered.questionVersion);
  assert.equal(bundle.response.officialTopicId, delivered.officialTopicId);
  assert.equal(bundle.response.cohort, delivered.cohort);
  assert.deepEqual(bundle.response.difficulty, delivered.difficulty);
  assert.equal(bundle.response.difficultyVersion, delivered.difficultyVersion);
  assert.equal(bundle.response.deliveredAt, delivered.deliveredAt);
  assert.equal(bundle.response.retries, 2);
  assert.equal(bundle.evidence.questionId, delivered.questionId);
  assert.equal(bundle.evidence.purpose, 'independent_check');
  assert.equal(bundle.evidence.practiceMethod, 'two-ways');
  assert.equal(bundle.evidence.variantFamilyId, delivered.variantFamilyId);
  assert.equal(bundle.evidence.evidenceGroupId, `sess_prov_1:${delivered.variantFamilyId}`);
  assert.deepEqual(bundle.evidence.hintUsage, { count: 0, maxLevel: 0 });
  assert.equal(bundle.evidence.independenceFlag, true);
  assert.equal(bundle.evaluation.evaluatorVersion, 'qbank-server-eval-v1');
  assert.equal(bundle.interpretation.internalConfidence, 'moderate');
  assert.equal(bundle.events.length, 0);
});

