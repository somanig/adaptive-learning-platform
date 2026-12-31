import assert from 'node:assert/strict';
import test from 'node:test';
import { CURRICULUM_OBJECTIVES } from '../../content/data/curriculum';
import type { ObjectiveProgressRecord } from '../../content/types/domain';
import { DEFAULT_ADAPTIVE_CONFIG } from '../config';
import { MemoryQuestionChooser } from '../memory';
import { createEmptyProgress } from '../progress';
import { runRecommendationPipeline } from '../recommendation';
import { updateObjectiveLearningState } from '../stateTransitions';
import { makeQuestion } from './helpers';
test('pipeline: deterministic output includes provenance metadata', () => {
  const rec = runRecommendationPipeline(
    { grade: 'P5', pathway: 'Standard', elapsedMinutes: 5 },
    {} as Record<string, ObjectiveProgressRecord>,
    DEFAULT_ADAPTIVE_CONFIG,
  );
  assert.ok(rec.recommendationId.startsWith('rec_'));
  assert.ok(rec.ruleId.length > 0);
  assert.equal(rec.configVersion, DEFAULT_ADAPTIVE_CONFIG.configVersion);
  assert.equal(rec.slpAlgorithmVersion, DEFAULT_ADAPTIVE_CONFIG.slpAlgorithmVersion);
  assert.ok(rec.candidatesEvaluated >= 1);
});
test('pipeline: objective priority is not overridden by question-bank availability', () => {
  const target = CURRICULUM_OBJECTIVES.find(
    (obj) => obj.level === 'P5' && obj.pathway === 'Standard' && obj.commonMisconceptions.length > 0,
  );
  assert.ok(target, 'Expected a P5 Standard objective with a defined misconception');
  const easierToServe = CURRICULUM_OBJECTIVES.find(
    (obj) => obj.level === target.level && obj.pathway === target.pathway && obj.id !== target.id,
  );
  assert.ok(easierToServe, 'Expected a second objective in the same cohort');
  const targetProgress = updateObjectiveLearningState({
    existing: undefined, objectiveId: target.id, mode: 'guided', correct: false, hintsUsed: 0,
    misconceptionCode: target.commonMisconceptions[0]?.code ?? 'synthetic_code',
    evidenceGroupId: 'priority_misconception_group',
  });
  const chooser = new MemoryQuestionChooser([
    makeQuestion({
      questionId: 'easier_question', objectiveId: easierToServe.id,
      purpose: 'guided_practice', level: easierToServe.level, pathway: easierToServe.pathway,
    }),
  ]);
  const recommendation = runRecommendationPipeline(
    { grade: target.level, pathway: target.pathway, chooser },
    { [target.id]: targetProgress },
    DEFAULT_ADAPTIVE_CONFIG,
  );
  assert.equal(recommendation.objective.id, target.id);
  assert.equal(recommendation.reasonType, 'remediation');
  assert.equal(recommendation.poolAvailability?.hasPublishedTasks, false);
});
test('pipeline: clearing a targeted misconception changes the next purpose from remediation to transfer verification', () => {
  const target = CURRICULUM_OBJECTIVES.find(
    (obj) => obj.level === 'P5' && obj.pathway === 'Standard' && obj.commonMisconceptions.length > 0,
  );
  assert.ok(target, 'Expected a P5 Standard objective with a defined misconception');
  const misconceptionCode = target.commonMisconceptions[0]?.code ?? 'synthetic_code';
  const guidedObservation = updateObjectiveLearningState({
    existing: undefined, objectiveId: target.id, mode: 'guided', correct: false, hintsUsed: 0,
    misconceptionCode, evidenceGroupId: 'recalibration_guided_group',
  });
  const before = runRecommendationPipeline(
    { grade: target.level, pathway: target.pathway },
    { [target.id]: guidedObservation },
    DEFAULT_ADAPTIVE_CONFIG,
  );
  assert.equal(before.objective.id, target.id);
  assert.equal(before.ruleId, 'RULE_MISCONCEPTION_INTERVENTION');
  assert.equal(before.reasonType, 'remediation');
  const independentlyRechecked = updateObjectiveLearningState({
    existing: guidedObservation, objectiveId: target.id, mode: 'independent', correct: true,
    hintsUsed: 0, misconceptionCode: '', resolvesMisconceptionCodes: [misconceptionCode],
    evidenceGroupId: 'recalibration_independent_group',
  });
  assert.deepEqual(independentlyRechecked.misconceptionTags, []);
  assert.equal(independentlyRechecked.status, 'approaching_independent');
  const after = runRecommendationPipeline(
    { grade: target.level, pathway: target.pathway },
    { [target.id]: independentlyRechecked },
    DEFAULT_ADAPTIVE_CONFIG,
  );
  assert.equal(after.objective.id, target.id);
  assert.equal(after.ruleId, 'RULE_TRANSFER_CHECK');
  assert.equal(after.reasonType, 'transfer_check');
});
test('pipeline: an unresolved direct prerequisite is recommended before a dependent objective', () => {
  const target = CURRICULUM_OBJECTIVES.find((objective) =>
    objective.prerequisites.some((prerequisiteId) => {
      const prerequisite = CURRICULUM_OBJECTIVES.find((item) => item.id === prerequisiteId);
      return Boolean(prerequisite && (prerequisite.level !== objective.level || prerequisite.pathway !== objective.pathway));
    }),
  );
  assert.ok(target, 'Expected a dependent objective with a prerequisite in another cohort');
  const prerequisiteId = target.prerequisites.find((id) => {
    const prerequisite = CURRICULUM_OBJECTIVES.find((item) => item.id === id);
    return Boolean(prerequisite && (prerequisite.level !== target.level || prerequisite.pathway !== target.pathway));
  });
  assert.ok(prerequisiteId);
  const prerequisite = CURRICULUM_OBJECTIVES.find((item) => item.id === prerequisiteId);
  assert.ok(prerequisite);
  const progressMap: Record<string, ObjectiveProgressRecord> = {};
  for (const objective of CURRICULUM_OBJECTIVES) {
    if (objective.level === target.level && objective.pathway === target.pathway) {
      progressMap[objective.id] = {
        ...createEmptyProgress(objective.id),
        status: 'demonstrated_independently',
        hasHistoricalDemonstration: true,
      };
    }
  }
  delete progressMap[target.id];
  progressMap[prerequisiteId] = { ...createEmptyProgress(prerequisiteId), status: 'evidence_gathering' };
  const chooser = new MemoryQuestionChooser([
    makeQuestion({
      questionId: 'prereq_question', objectiveId: prerequisite.id,
      purpose: 'guided_practice', level: prerequisite.level, pathway: prerequisite.pathway,
    }),
  ]);
  const recommendation = runRecommendationPipeline(
    { grade: target.level, pathway: target.pathway, chooser },
    progressMap,
    DEFAULT_ADAPTIVE_CONFIG,
  );
  assert.equal(recommendation.reasonType, 'prerequisite_bridge');
  assert.equal(recommendation.objective.id, prerequisiteId);
  assert.equal(recommendation.prerequisiteBridgeId, target.id);
});
test('pipeline: elapsedMinutes >= maxSuggestedMinutes triggers session_pause_prompt', () => {
  const limit = DEFAULT_ADAPTIVE_CONFIG.proposalWeights.maxSuggestedMinutes;
  const rec = runRecommendationPipeline(
    { grade: 'P3', pathway: 'Core', elapsedMinutes: limit },
    {} as Record<string, ObjectiveProgressRecord>,
    DEFAULT_ADAPTIVE_CONFIG,
  );
  assert.equal(rec.reasonType, 'session_pause_prompt');
  assert.equal(rec.ruleId, 'AGE_DURATION_POLICY');
});
test('8. adaptive pipeline routes approaching_independent to transfer and retention_check_due to retention', () => {
  const base: ObjectiveProgressRecord = {
    ...createEmptyProgress('p1_number_bonds_10'),
    status: 'approaching_independent', attempts: 2, distinctEvidenceGroups: 2,
    guidedCorrect: 1, guidedTotal: 1, independentCorrect: 1, independentTotal: 1,
    confidence: 'moderate',
  };
  const chooser = new MemoryQuestionChooser([
    makeQuestion({ questionId: 'transfer_q', objectiveId: 'p1_number_bonds_10', purpose: 'transfer' }),
    makeQuestion({ questionId: 'retention_q', objectiveId: 'p1_number_bonds_10', purpose: 'retention_check' }),
  ]);
  const transferRec = runRecommendationPipeline(
    { grade: 'P1', pathway: 'Core', elapsedMinutes: 5, chooser },
    { p1_number_bonds_10: base },
    DEFAULT_ADAPTIVE_CONFIG,
  );
  assert.equal(transferRec.reasonType, 'transfer_check');
  assert.equal(transferRec.selectedQuestion?.purpose, 'transfer');
  assert.equal(transferRec.selectedQuestion?.objectiveId, 'p1_number_bonds_10');
  const retentionRec = runRecommendationPipeline(
    { grade: 'P1', pathway: 'Core', elapsedMinutes: 5, chooser },
    {
      p1_number_bonds_10: {
        ...base, status: 'retention_check_due', hasHistoricalDemonstration: true,
        nextReviewDueAt: '2026-01-01T00:00:00.000Z',
      },
    },
    DEFAULT_ADAPTIVE_CONFIG,
  );
  assert.equal(retentionRec.reasonType, 'retention_check');
  assert.equal(retentionRec.selectedQuestion?.purpose, 'retention_check');
});
