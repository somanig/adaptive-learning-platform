import assert from 'node:assert/strict';
import test from 'node:test';
import { CURRICULUM_OBJECTIVES as CLIENT_CURRICULUM_OBJECTIVES } from '../data/curriculum';
import {
  evaluateServerStaticQuestionAnswer,
  getGeneratedP6PublicQuestionRecords,
  getServerStaticFallbackCorpus,
} from '../staticFallback';
import { isQuestionEligibleForStudentDelivery } from '../lib/questionBankPolicy';

test('P6 technical-preview banks are excluded from the student-delivery artifact until independent review approval', () => {
  const generatedObjectives = CLIENT_CURRICULUM_OBJECTIVES.filter((objective) =>
    objective.id.startsWith('p6s_bank_'),
  );
  assert.equal(generatedObjectives.length, 8);
  const corpus = getServerStaticFallbackCorpus();
  assert.equal(
    corpus.publicRecords.filter((record) => record.objectiveId.startsWith('p6s_bank_')).length,
    0,
    'Unapproved P6 technical-preview records must not enter the public runtime artifact.',
  );
  assert.equal(
    [...corpus.confidentialById.values()].filter((record) =>
      record.objectiveId.startsWith('p6s_bank_'),
    ).length,
    1600,
    'Server-side P6 preview evaluator corpus remains available for controlled review tooling.',
  );

  const generatedP6PublicQuestions = getGeneratedP6PublicQuestionRecords();
  assert.equal(
    generatedP6PublicQuestions.length,
    0,
    'Unapproved P6 technical-preview records must be excluded from the public runtime artifact.',
  );
  const generatedQuestionIds = new Set(generatedP6PublicQuestions.map((question) => question.questionId));
  const serverGeneratedP6 = corpus.publicRecords.filter((question) =>
    generatedQuestionIds.has(question.questionId),
  );
  assert.equal(serverGeneratedP6.length, generatedP6PublicQuestions.length);
  assert.equal(
    corpus.publicRecords.filter((question) => question.cohort === 'P6_Standard').length,
    36,
    'Only the 36 previously reviewed historical P6 Standard static seeds remain student-deliverable',
  );
});

test('server static fallback evaluates deterministically when the store is unavailable or empty', () => {
  const choiceCorrect = evaluateServerStaticQuestionAnswer({
    questionId: 'p1_nb_i1',
    rawInput: '2',
    isSkipped: false,
  });
  assert.ok(choiceCorrect);
  assert.equal(choiceCorrect.outcome, 'correct');
  assert.equal(choiceCorrect.score, 1);

  const choiceWrong = evaluateServerStaticQuestionAnswer({
    questionId: 'p1_nb_i1',
    rawInput: '18',
    isSkipped: false,
  });
  assert.ok(choiceWrong);
  assert.equal(choiceWrong.outcome, 'incorrect');
  assert.equal(choiceWrong.misconceptionCode, 'added_instead_of_part');

  const fracCorrect = evaluateServerStaticQuestionAnswer({
    questionId: 'p3_eq_i1',
    rawInput: '2/5',
    isSkipped: false,
  });
  assert.ok(fracCorrect);
  assert.equal(fracCorrect.outcome, 'correct');

  assert.equal(
    evaluateServerStaticQuestionAnswer({
      questionId: 'p4_ang_g1',
      rawInput: 'Obtuse',
      isSkipped: false,
      allowUnpublished: false,
    }),
    null,
  );
  assert.equal(
    evaluateServerStaticQuestionAnswer({
      questionId: 'p1_add20_i1',
      rawInput: '13',
      isSkipped: false,
      allowUnpublished: false,
    }),
    null,
  );
});

test('server evaluation refuses unapproved P6 technical-preview records through static fallback', () => {
  const corpus = getServerStaticFallbackCorpus();
  const candidate = [...corpus.confidentialById.values()].find(
    (record) => record.objectiveId.startsWith('p6s_bank_') && record.questionId.includes('_gp_'),
  );
  assert.ok(candidate);
  assert.equal(
    evaluateServerStaticQuestionAnswer({
      questionId: candidate.questionId,
      rawInput: candidate.canonicalAnswer,
      isSkipped: false,
    }),
    null,
    'Unapproved content must not be evaluable through the student-facing static endpoint.',
  );
});

test('server static fallback corpus exposes only public-safe fields for deliverable records', () => {
  const corpus = getServerStaticFallbackCorpus();
  const deliverable = corpus.publicRecords.filter((record) =>
    isQuestionEligibleForStudentDelivery(record),
  );
  assert.equal(deliverable.length, 43);
  for (const record of deliverable) {
    const json = JSON.stringify(record);
    for (const forbidden of [
      '"canonicalAnswer"',
      '"acceptedEquivalents"',
      '"correctOptionIds"',
      '"isCorrect"',
      '"evaluator"',
      '"L4"',
      '"solutionSummary"',
      '"workedSolution"',
      '"simulatedTutorNote"',
    ]) {
      assert.equal(json.includes(forbidden), false, `Public record leaked ${forbidden}`);
    }
  }
});
