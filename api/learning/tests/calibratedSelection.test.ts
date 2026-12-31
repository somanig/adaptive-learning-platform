import assert from 'node:assert/strict';
import test from 'node:test';
import type { CalibratedCandidateQuestion, CalibratedQuestionLookup } from '../ports';
import { rankCalibratedCandidates, selectCalibratedQuestion, type CalibratedSelectionRequest } from '../calibratedSelection';

function candidate(overrides: Partial<CalibratedCandidateQuestion> & { questionId: string }): CalibratedCandidateQuestion {
  return {
    questionId: overrides.questionId,
    legacyItemId: overrides.legacyItemId ?? overrides.questionId,
    objectiveId: overrides.objectiveId ?? 'p6s_ratio_1',
    level: overrides.level ?? 'P6',
    pathway: overrides.pathway ?? 'Standard',
    purpose: overrides.purpose ?? 'guided_practice',
    format: overrides.format ?? 'single_choice',
    variantFamilyId: overrides.variantFamilyId ?? `vf_${overrides.questionId}`,
    publicationStatus: overrides.publicationStatus ?? 'published',
    isActive: overrides.isActive ?? true,
    quarantineStatus: overrides.quarantineStatus ?? 'none',
  };
}

function request(overrides: Partial<CalibratedSelectionRequest> = {}): CalibratedSelectionRequest {
  return {
    objectiveId: 'p6s_ratio_1', level: 'P6', pathway: 'Standard', purpose: 'guided_practice',
    targetLevel: 4, exposedQuestionIds: [], recentVariantFamilies: [], recentFormats: [],
    allowPurposeFallback: false, ...overrides,
  };
}

function lookup(candidates: CalibratedCandidateQuestion[], levels: Record<string, number>): CalibratedQuestionLookup {
  return {
    getPublicQuestion: async (questionId) => candidates.find((q) => q.questionId === questionId) ?? null,
    getInternalDifficultyLevel: async (questionId) => levels[questionId] ?? null,
  };
}

test('P6 selection refuses technical-preview content before independent approval', async () => {
  const preview = candidate({ questionId: 'preview_1', publicationStatus: 'unpublished_draft', isActive: false });
  const candidates = [{ question: preview, internalDifficultyLevel: 1 }];
  assert.equal(await selectCalibratedQuestion(request(), candidates, lookup([preview], { preview_1: 1 })), null);
  assert.equal(await selectCalibratedQuestion(request({ pathway: 'Foundation' }), candidates, lookup([preview], { preview_1: 1 })), null);
});

test('P6 selection ranks purpose, exposure, family, format and difficulty penalties', () => {
  const exposed = candidate({ questionId: 'a_exposed' });
  const wrongPurpose = candidate({ questionId: 'b_wrong_purpose', purpose: 'independent_check' });
  const best = candidate({ questionId: 'c_best' });
  const ranked = rankCalibratedCandidates(
    [
      { question: exposed, internalDifficultyLevel: 4 },
      { question: wrongPurpose, internalDifficultyLevel: 4 },
      { question: best, internalDifficultyLevel: 5 },
    ],
    request({ exposedQuestionIds: ['a_exposed'], allowPurposeFallback: true, targetLevel: 5 }),
  );
  assert.deepEqual(ranked.map((entry) => entry.question.questionId), ['c_best', 'a_exposed', 'b_wrong_purpose']);
  const strict = rankCalibratedCandidates(
    [{ question: wrongPurpose, internalDifficultyLevel: 4 }, { question: best, internalDifficultyLevel: 5 }],
    request(),
  );
  assert.deepEqual(strict.map((entry) => entry.question.questionId), ['c_best']);
});

test('P6 selection verifies the selected record and difficulty against the backing store', async () => {
  const first = candidate({ questionId: 'first' });
  const second = candidate({ questionId: 'second' });
  const candidates = [{ question: first, internalDifficultyLevel: 2 }, { question: second, internalDifficultyLevel: 4 }];
  const falseLookup: CalibratedQuestionLookup = {
    getPublicQuestion: async (questionId) =>
      questionId === 'first' ? null : candidates.find((entry) => entry.question.questionId === questionId)?.question ?? null,
    getInternalDifficultyLevel: async () => 9,
  };
  assert.equal(await selectCalibratedQuestion(request(), candidates, falseLookup), null);
  const secondOnly: CalibratedQuestionLookup = {
    getPublicQuestion: async (questionId) => (questionId === 'second' ? second : null),
    getInternalDifficultyLevel: async (questionId) => (questionId === 'second' ? 4 : null),
  };
  assert.equal((await selectCalibratedQuestion(request(), candidates, secondOnly))?.questionId, 'second');
});
