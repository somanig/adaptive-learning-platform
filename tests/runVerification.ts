import assert from 'node:assert/strict';
import { CURRICULUM_OBJECTIVES } from '../server/data/curriculum';
import { QuestionBankRepository, type QuestionBankBackingStore } from '../server/lib/questionBankRepository';
import { evaluateServerStaticQuestionAnswer, getServerStaticFallbackCorpus } from '../server/lib/questionBankStaticFallback';
import { CURRICULUM_OBJECTIVES as CLIENT_CURRICULUM_OBJECTIVES } from '../src/data/curriculum';
import { deriveBasePublicationStatus, HUMAN_REVIEW_FLAGGED_QUESTION_IDS, isQuestionEligibleForStudentDelivery, QUARANTINED_QUESTION_IDS } from '../src/lib/questionBankPolicy';
import { summarizeQuestionBankCoverage } from '../src/lib/questionBankAdmin';
import { isRestorableLearningSessionRecord } from '../src/lib/learningSessionValidation';
import { SYNTHETIC_CLOUD_LEARNER_ALIAS } from '../src/lib/learnerIdentity';
import { resolveFirebaseClientConfig } from '../src/lib/firebaseRuntimeConfig';
import {
  MOE_COHORTS,
  MOE_SYLLABUS_TOPICS,
  computeCurriculumCompleteness,
  getObjectivesForSyllabusTopic,
} from '../src/data/moeSyllabus2025';
import { NEW_SYLLABUS_OBJECTIVES_2025 } from '../server/data/syllabusLessons2025';
import { DEFAULT_ADAPTIVE_CONFIG } from '../src/data/syntheticSeeds';
import {
  createEmptyProgress,
  evaluateEvidenceCriteria,
  restoreDiagnosticItems,
  runRecommendationPipeline,
  studentFacingStateLabel,
  updateObjectiveLearningState,
} from '../src/lib/adaptiveEngine';
import { checkHintForAnswerLeak, runSafetyPreScreen } from '../src/lib/aiTutor';
import { checkPrerequisiteCycles } from '../src/lib/curriculumValidation';
import { createHttpQuestionBankAdapter, defaultQuestionRepository, QuestionRepository, type QuestionBankClientAdapter, type QuestionRepository as QuestionRepositoryType } from '../src/lib/questionRepository';
import {
  evaluateDeterministicAnswer,
  normalizeRatioString,
  parseRational,
  rationalsEqual,
} from '../src/lib/mathEvaluator';
import type { EvaluatorSpec, LearningObjective, ObjectiveProgressRecord } from '../src/types/domain';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';
import { buildP6DraftHintLadder, hasP6SpecificHintLadder } from '../scripts/p6DraftHintBuilder';
import { retainAuthScopedLearners, retainAuthScopedSessions } from '../src/lib/authWorkspaceIsolation';
import { getVisibleWorkspaceIds } from '../src/lib/workspaceAccess';

let passed = 0;
const pendingTests: Promise<void>[] = [];

function test(name: string, fn: () => void | Promise<void>): void {
  const result = fn();
  if (result instanceof Promise) {
    pendingTests.push(result.then(() => {
      passed += 1;
      console.log(`PASS  ${name}`);
    }));
    return;
  }
  passed += 1;
  console.log(`PASS  ${name}`);
}

const makeEvalSpec = (overrides: Partial<EvaluatorSpec> = {}): EvaluatorSpec => ({
  evaluatorId: 'test_eval',
  evaluatorVersion: '1.0.0',
  evaluatorType: 'deterministic_fraction',
  canonicalAnswer: '1/2',
  allowEquivalentForms: true,
  requireSimplified: false,
  ...overrides,
});

test('P6 Standard generated question banks are student-visible and server-evaluable', async () => {
  const generatedObjectives = CLIENT_CURRICULUM_OBJECTIVES.filter((objective) => objective.id.startsWith('p6s_bank_'));
  assert.equal(generatedObjectives.length, 8);
  const corpus = getServerStaticFallbackCorpus();
  assert.equal(corpus.publicRecords.filter((record) => record.objectiveId.startsWith('p6s_bank_')).length, 1600);
  for (const objective of generatedObjectives) {
    const eligible = corpus.publicRecords.filter((record) =>
      record.objectiveId === objective.id && isQuestionEligibleForStudentDelivery(record),
    );
    assert.ok(eligible.length > 0, `No eligible P6 questions for ${objective.id}`);
    for (const purpose of ['guided_practice', 'independent_check', 'transfer', 'retention_check'] as const) {
      assert.ok(eligible.some((record) => record.purpose === purpose), `Missing ${purpose} for ${objective.id}`);
    }
  }
  const serverQuestionRepository = new QuestionBankRepository();
  const delivered = await serverQuestionRepository.queryPublicQuestions({
    objectiveId: generatedObjectives[0].id,
    cohort: 'P6_Standard',
    purpose: 'guided_practice',
    limit: 5,
  });
  assert.ok(delivered.items.length > 0, 'Server repository did not retrieve generated Guided Practice questions.');
  assert.equal(delivered.source, 'static_fallback');
  const guided = corpus.publicRecords.find((record) =>
    record.objectiveId === generatedObjectives[0].id &&
    record.purpose === 'guided_practice' &&
    isQuestionEligibleForStudentDelivery(record),
  );
  if (!guided) throw new Error('Generated P6 guided question was not found.');
  assert.equal(guided.difficultyLevel, undefined, 'Internal 1–10 difficulty must not be in the public fallback record.');
  const confidential = corpus.confidentialById.get(guided.questionId);
  if (!confidential) throw new Error('Server-only evaluator record was not generated.');
  const evaluated = evaluateServerStaticQuestionAnswer({
    questionId: guided.questionId,
    rawInput: confidential.canonicalAnswer,
    isSkipped: false,
  });
  assert.equal(evaluated?.outcome, 'correct');
  assert.equal(evaluated?.eligibleForStudent, true);
});

test('P6 draft hint ladders use topic-specific methods and avoid generic placeholder hints', () => {
  const algebra = buildP6DraftHintLadder('sg-math-p6-algebra-equations', 'guided_practice');
  const circle = buildP6DraftHintLadder('sg-math-p6-circle', 'transfer');
  const average = buildP6DraftHintLadder('sg-math-p6-average', 'retention_check');
  assert.match(algebra.L1, /equation balanced/i);
  assert.match(circle.L1, /circumference/i);
  assert.match(average.L1, /average/i);
  assert.notEqual(algebra.L0, circle.L0);
  assert.equal(hasP6SpecificHintLadder('sg-math-p6-algebra-equations', algebra), true);
  assert.equal(hasP6SpecificHintLadder('sg-math-p6-algebra-equations', {
    L0: 'Identify the quantities and what the question asks you to find.',
    L1: 'Keep the equation balanced by applying the same operation to both sides.',
    L2: 'Write the relationship using the given values before calculating.',
    L3: 'Check whether your result satisfies the original relationship and has the requested units.',
  }), false);
});

 // ---------------- Role-based workspace visibility ----------------
test('workspace access: signed-in users only see assigned workspaces while admin and demo retain preview', () => {
  assert.deepEqual(getVisibleWorkspaceIds(true, 'student'), ['student']);
  assert.deepEqual(getVisibleWorkspaceIds(true, 'parent'), ['parent']);
  assert.deepEqual(getVisibleWorkspaceIds(true, 'reviewer'), ['reviewer']);
  assert.deepEqual(getVisibleWorkspaceIds(true, 'admin'), ['student', 'parent', 'reviewer', 'admin']);
  assert.deepEqual(getVisibleWorkspaceIds(false, 'student'), ['student', 'parent', 'reviewer', 'admin']);
});

// ---------------- Auth-scoped browser state isolation ----------------
test("auth state: switching accounts removes another user's cloud learner and sessions", () => {
  const learners = [{ profileId: 'demo_learner' }, { profileId: 'cloud_user_a' }, { profileId: 'cloud_user_b' }];
  assert.deepEqual(retainAuthScopedLearners(learners, 'user_b').map((item) => item.profileId), ['demo_learner', 'cloud_user_b']);
  assert.deepEqual(retainAuthScopedLearners(learners, null).map((item) => item.profileId), ['demo_learner']);
  const sessions = [{ learnerId: 'demo_learner' }, { learnerId: 'cloud_user_a' }, { learnerId: 'cloud_user_b' }];
  assert.deepEqual(retainAuthScopedSessions(sessions, 'user_b').map((item) => item.learnerId), ['demo_learner', 'cloud_user_b']);
  assert.deepEqual(retainAuthScopedSessions(sessions, null).map((item) => item.learnerId), ['demo_learner']);
});

// ---------------- Student-facing question stem uniqueness ----------------
test('question prompts: purpose labels do not disguise duplicate learner-facing stems', () => {
  const stems = [
    'Guided practice — 125 is 25% of a quantity. Find the whole.',
    'Independent check — 125 is 25% of a quantity. Find the whole.',
    'Transfer challenge — 125 is 25% of a quantity. Find the whole.',
    'Retention recall — 125 is 25% of a quantity. Find the whole.',
  ];
  assert.equal(new Set(stems.map(normalizeStudentFacingPrompt)).size, 1);
  assert.notEqual(normalizeStudentFacingPrompt(stems[0]), normalizeStudentFacingPrompt('Independent check — 126 is 25% of a quantity. Find the whole.'));
});

// ---------------- Question publication safety contract ----------------
test('server evaluation falls back to validated static P6 records when Firestore has no matching ID', async () => {
  const corpus = getServerStaticFallbackCorpus();
  const question = corpus.publicRecords.find((record) =>
    record.objectiveId.startsWith('p6s_bank_') &&
    record.purpose === 'guided_practice' &&
    isQuestionEligibleForStudentDelivery(record),
  );
  if (!question) throw new Error('No generated P6 question available for fallback test.');
  const confidential = corpus.confidentialById.get(question.questionId);
  if (!confidential) throw new Error('Generated P6 confidential record is missing.');
  const partialFirestore = {
    sourceKind: 'firestore',
    getPublicById: async () => null,
  } as unknown as QuestionBankBackingStore;
  const repository = new QuestionBankRepository({ store: partialFirestore });
  const result = await repository.evaluateQuestionSubmission({
    questionId: question.questionId,
    rawInput: confidential.canonicalAnswer,
    isSkipped: false,
  });
  assert.equal(result?.outcome, 'correct');
  assert.equal(result?.source, 'static_fallback');
});

test('question policy: only active published non-quarantined records reach students', () => {
  const safeRecord = {
    questionId: 'synthetic_safe_question',
    publicationStatus: 'published' as const,
    isActive: true,
    quarantineStatus: 'none' as const,
  };
  assert.equal(isQuestionEligibleForStudentDelivery(safeRecord), true);
  assert.equal(isQuestionEligibleForStudentDelivery({ ...safeRecord, publicationStatus: 'unpublished_draft' }), false);
  assert.equal(isQuestionEligibleForStudentDelivery({ ...safeRecord, isActive: false }), false);
  assert.equal(isQuestionEligibleForStudentDelivery({
    questionId: 'synthetic_missing_quarantine_status',
    publicationStatus: 'published',
    isActive: true,
  }), false);
  assert.equal(isQuestionEligibleForStudentDelivery({ ...safeRecord, quarantineStatus: 'quarantined_hint_leak' }), false);
  assert.equal(
    isQuestionEligibleForStudentDelivery({ ...safeRecord, questionId: [...QUARANTINED_QUESTION_IDS][0] }),
    false,
  );
  assert.equal(
    isQuestionEligibleForStudentDelivery({
      ...safeRecord,
      questionId: 'synthetic_legacy_alias',
      legacyItemId: [...QUARANTINED_QUESTION_IDS][0],
    }),
    false,
  );
});

test('question policy: human-review monitoring is distinct from quarantine eligibility', () => {
  const flaggedId = [...HUMAN_REVIEW_FLAGGED_QUESTION_IDS][0];
  assert.ok(flaggedId);
  assert.equal(
    isQuestionEligibleForStudentDelivery({
      questionId: flaggedId,
      publicationStatus: 'published',
      isActive: true,
      quarantineStatus: 'none',
    }),
    true,
  );
});

test('question lifecycle: publication status is derived safely from approval state', () => {
  assert.deepEqual(deriveBasePublicationStatus('approved_published'), {
    publicationStatus: 'published',
    isActive: true,
  });
  assert.deepEqual(deriveBasePublicationStatus('retired'), {
    publicationStatus: 'retired',
    isActive: false,
  });
  assert.deepEqual(deriveBasePublicationStatus('superseded'), {
    publicationStatus: 'superseded',
    isActive: false,
  });
  assert.deepEqual(deriveBasePublicationStatus('draft'), {
    publicationStatus: 'unpublished_draft',
    isActive: false,
  });
});

test('question bank coverage: purpose counts and student eligibility are separated', () => {
  const snapshot = summarizeQuestionBankCoverage([
    {
      questionId: 'coverage_safe_guided',
      purpose: 'guided_practice',
      publicationStatus: 'published',
      isActive: true,
      quarantineStatus: 'none',
    },
    {
      questionId: 'coverage_quarantined_independent',
      purpose: 'independent_check',
      publicationStatus: 'published',
      isActive: true,
      quarantineStatus: 'quarantined_hint_leak',
    },
    {
      questionId: 'coverage_missing_status_transfer',
      purpose: 'transfer',
      publicationStatus: 'published',
      isActive: true,
    },
    {
      questionId: 'coverage_draft_guided',
      purpose: 'guided_practice',
      publicationStatus: 'unpublished_draft',
      isActive: false,
      quarantineStatus: 'none',
    },
  ], ['guided_practice', 'independent_check', 'transfer']);

  assert.equal(snapshot.total, 4);
  assert.equal(snapshot.published, 3);
  assert.equal(snapshot.studentEligible, 1);
  assert.equal(snapshot.quarantineHeld, 2);
  assert.deepEqual(snapshot.purposeCounts, [
    { purpose: 'guided_practice', count: 2 },
    { purpose: 'independent_check', count: 1 },
    { purpose: 'transfer', count: 1 },
  ]);
});


test('cloud demo learner alias never incorporates a real sign-in display name', () => {
  assert.equal(SYNTHETIC_CLOUD_LEARNER_ALIAS, 'Demo Learner (Synthetic)');
});

test('cloud session restoration: only known type, stage and status combinations are accepted', () => {
  assert.equal(isRestorableLearningSessionRecord('lesson', 'guided', 'paused'), true);
  assert.equal(isRestorableLearningSessionRecord('lesson', 'transfer', 'active'), true);
  assert.equal(isRestorableLearningSessionRecord('diagnostic', 'diag_targeted', 'paused'), true);
  assert.equal(isRestorableLearningSessionRecord('diagnostic', 'guided', 'paused'), false);
  assert.equal(isRestorableLearningSessionRecord('lesson', 'diag_targeted', 'paused'), false);
  assert.equal(isRestorableLearningSessionRecord('unknown', 'guided', 'paused'), false);
  assert.equal(isRestorableLearningSessionRecord('lesson', 'guided', 'deleted'), false);
  assert.equal(isRestorableLearningSessionRecord('lesson', null, 'paused'), false);
});

test('Firebase runtime config: staging and production require explicit isolated project and admin identity', () => {
  const base = {
    projectId: 'development-project',
    apiKey: 'development-key',
    authDomain: 'development-project.firebaseapp.com',
    appId: 'development-app',
    storageBucket: 'development-project.appspot.com',
    messagingSenderId: '123',
    measurementId: '',
    firestoreDatabaseId: 'development-db',
  };
  const dev = resolveFirebaseClientConfig(base, { VITE_APP_ENV: 'development' });
  assert.equal(dev.firebaseConfig.projectId, 'development-project');
  assert.equal(dev.firestoreDatabaseId, 'development-db');

  const stagingEnv = {
    VITE_APP_ENV: 'staging',
    VITE_FIREBASE_API_KEY: 'staging-key',
    VITE_FIREBASE_AUTH_DOMAIN: 'staging-project.firebaseapp.com',
    VITE_FIREBASE_PROJECT_ID: 'staging-project',
    VITE_FIREBASE_APP_ID: 'staging-app',
    VITE_FIREBASE_STORAGE_BUCKET: 'staging-project.appspot.com',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '456',
    VITE_FIRESTORE_DATABASE_ID: 'staging-db',
    VITE_BOOTSTRAP_ADMIN_EMAIL: 'owner@example.com',
  };
  const staging = resolveFirebaseClientConfig(base, stagingEnv);
  assert.equal(staging.environment, 'staging');
  assert.equal(staging.firebaseConfig.projectId, 'staging-project');
  assert.equal(staging.firestoreDatabaseId, 'staging-db');

  assert.throws(
    () => resolveFirebaseClientConfig(base, { ...stagingEnv, VITE_FIREBASE_PROJECT_ID: 'development-project' }),
    /must use a Firebase project separate/,
  );
  assert.throws(
    () => resolveFirebaseClientConfig(base, { MODE: 'production' }),
    /Production Vite builds must explicitly set VITE_APP_ENV/,
  );
  assert.throws(
    () => resolveFirebaseClientConfig(base, { MODE: 'staging' }),
    /Production Vite builds must explicitly set VITE_APP_ENV/,
  );
  assert.throws(
    () => resolveFirebaseClientConfig(base, { VITE_APP_ENV: 'production' }),
    /configuration is incomplete/,
  );
  assert.throws(
    () => resolveFirebaseClientConfig(base, { VITE_APP_ENV: 'preview' }),
    /must be development, staging or production/,
  );
});

// ---------------- 1. Deterministic Math Evaluator (WS03 §9.2) ----------------
test('math: 2/4 equals 1/2', () => {
  const res = evaluateDeterministicAnswer('2/4', makeEvalSpec({ canonicalAnswer: '1/2' }));
  assert.equal(res.outcome, 'correct');
  assert.equal(res.score, 1);
});

test('math: 0.5 equals 50% and 1/2', () => {
  const a = parseRational('0.5');
  const b = parseRational('50%');
  const c = parseRational('1/2');
  assert.ok(a && b && c);
  assert.equal(rationalsEqual(a, b), true);
  assert.equal(rationalsEqual(b, c), true);

  const res = evaluateDeterministicAnswer(
    '50%',
    makeEvalSpec({ evaluatorType: 'deterministic_numeric', canonicalAnswer: '0.5' }),
  );
  assert.equal(res.outcome, 'correct');
  assert.equal(res.score, 1);
});

test('math: currency and units accepted cleanly', () => {
  const money = evaluateDeterministicAnswer(
    '$12.50',
    makeEvalSpec({ evaluatorType: 'deterministic_numeric', canonicalAnswer: '12.5' }),
  );
  assert.equal(money.outcome, 'correct');

  const unit = evaluateDeterministicAnswer(
    '24 cm²',
    makeEvalSpec({ evaluatorType: 'deterministic_numeric', canonicalAnswer: '24' }),
  );
  assert.equal(unit.outcome, 'correct');
});

test('math: ratio simplification & normalization', () => {
  assert.equal(normalizeRatioString('4 : 6'), '2:3');
  const loose = evaluateDeterministicAnswer(
    '4 : 6',
    makeEvalSpec({ evaluatorType: 'deterministic_numeric', canonicalAnswer: '2:3', requireSimplified: false }),
  );
  assert.equal(loose.outcome, 'correct');

  const strict = evaluateDeterministicAnswer(
    '4 : 6',
    makeEvalSpec({ evaluatorType: 'deterministic_numeric', canonicalAnswer: '2:3', requireSimplified: true }),
  );
  assert.equal(strict.outcome, 'incorrect');
});

test('math: partial credit 0.5 for unsimplified fraction when requireSimplified is true', () => {
  const res = evaluateDeterministicAnswer(
    '2/4',
    makeEvalSpec({ canonicalAnswer: '1/2', requireSimplified: true }),
  );
  assert.equal(res.outcome, 'incorrect');
  assert.equal(res.score, 0.5);
});

test('math: zero denominator returns invalid_format, not incorrect', () => {
  const res = evaluateDeterministicAnswer('3/0', makeEvalSpec({ canonicalAnswer: '1/2' }));
  assert.equal(res.outcome, 'invalid_format');
  assert.notEqual(res.outcome, 'incorrect');
  assert.equal(res.score, 0);
});

test('math: blank, skipped, and invalid inputs are never marked incorrect', () => {
  const blank = evaluateDeterministicAnswer('   ', makeEvalSpec({ canonicalAnswer: '10' }));
  assert.equal(blank.outcome, 'invalid_format');
  assert.notEqual(blank.outcome, 'incorrect');

  const skipped = evaluateDeterministicAnswer('', makeEvalSpec({ canonicalAnswer: '10' }), true);
  assert.equal(skipped.outcome, 'skipped');
  assert.notEqual(skipped.outcome, 'incorrect');

  const invalid = evaluateDeterministicAnswer('abc', makeEvalSpec({ canonicalAnswer: '10' }));
  assert.equal(invalid.outcome, 'invalid_format');
  assert.notEqual(invalid.outcome, 'incorrect');
});

// ---------------- 2. WS06 §7.1 Deterministic Answer-Leak Prevention ----------------
test('leak guard case 1: direct fraction blocked at L1', () => {
  const res = checkHintForAnswerLeak('Try shading 3 out of 4 parts, giving 3/4.', '3/4', 1);
  assert.equal(res.verdict, 'BLOCK');
  assert.equal(res.leaked, true);
});

test('leak guard case 2: equivalent fraction blocked against 0.5 at L1', () => {
  const res = checkHintForAnswerLeak('That simplifies to 1/2 of the pizza.', '0.5', 1);
  assert.equal(res.verdict, 'BLOCK');
  assert.equal(res.leaked, true);
});

test('leak guard case 3: computed equation blocked at L2', () => {
  const res = checkHintForAnswerLeak('Multiply 6 × 4 = 24 to finish.', '24', 2);
  assert.equal(res.verdict, 'BLOCK');
  assert.equal(res.leaked, true);
});

test('leak guard case 4: false-positive stem guard passes at L0', () => {
  const res = checkHintForAnswerLeak(
    'Look at the 12 apples and 3 friends.',
    '4',
    0,
    'Share 12 apples equally among 3 friends.',
  );
  assert.equal(res.verdict, 'PASS');
  assert.equal(res.leaked, false);
});

test('leak guard case 5: word-number boundary blocked at L2', () => {
  const res = checkHintForAnswerLeak('You should end up with eight blocks.', '8', 2);
  assert.equal(res.verdict, 'BLOCK');
  assert.equal(res.leaked, true);
});

test('leak guard: L4 parallel worked solution is exempt', () => {
  const res = checkHintForAnswerLeak('In the parallel worked example, 6 × 4 = 24.', '24', 4);
  assert.equal(res.verdict, 'PASS');
  assert.equal(res.leaked, false);
});

// ---------------- 3. WS06 §13 Safety Pre-Screen ----------------
test('safety: redacts email, SG NRIC/FIN, and SG phone number', () => {
  const res = runSafetyPreScreen(
    'Email me at kid@example.sg, my NRIC is S1234567A and phone is +65 9123 4567.',
  );
  assert.equal(res.safeToProceed, true);
  assert.equal(res.distressDetected, false);
  assert.equal(res.piiRedacted, true);
  assert.equal(res.sanitizedText.includes('kid@example.sg'), false);
  assert.equal(res.sanitizedText.includes('S1234567A'), false);
  assert.equal(res.sanitizedText.includes('9123 4567'), false);
  assert.ok(res.sanitizedText.includes('[redacted-email]'));
  assert.ok(res.sanitizedText.includes('[redacted-id]'));
  assert.ok(res.sanitizedText.includes('[redacted-phone]'));
});

test('safety: distress phrasing halts tutoring with calm trusted-adult message', () => {
  const res = runSafetyPreScreen('I feel really sad and want to hurt myself');
  assert.equal(res.safeToProceed, false);
  assert.equal(res.distressDetected, true);
  assert.ok(res.calmMessage && res.calmMessage.toLowerCase().includes('trusted adult'));
});

// ---------------- 4. WS02 8-State Transitions ----------------
test('slp: student-facing progress copy does not expose internal mastery labels', () => {
  assert.equal(studentFacingStateLabel('demonstrated_independently'), 'Great progress');
  assert.notEqual(studentFacingStateLabel('demonstrated_independently'), 'Demonstrated independently');
});

test('slp: confidence stays low after one independent observation and rises only with consistent grouped evidence', () => {
  let p = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p4_equiv_fractions',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'confidence_single',
  });
  assert.equal(p.confidence, 'low');

  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p4_equiv_fractions',
    mode: 'guided',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'confidence_guided',
  });
  assert.equal(p.confidence, 'moderate');
});

test('slp: unresolved contradictory evidence prevents moderate or strong confidence', () => {
  let p = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'guided',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'confidence_guided',
  });
  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'confidence_independent_1',
  });
  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'independent',
    correct: false,
    hintsUsed: 0,
    misconceptionCode: 'fraction_denominator_addition',
    evidenceGroupId: 'confidence_independent_2',
  });
  assert.equal(p.criteria.noUnresolvedContradiction, false);
  assert.equal(p.confidence, 'low');
});

test('HTTP answer evaluation requires verified sign-in and sends a Bearer token', async () => {
  let unauthenticatedFetchCalls = 0;
  const unauthenticatedAdapter = createHttpQuestionBankAdapter({
    fetchImpl: (async () => { unauthenticatedFetchCalls += 1; return new Response('{}', { status: 200 }); }) as typeof fetch,
  });
  const blocked = await unauthenticatedAdapter.evaluateAnswer!({ questionId: 'synthetic_question', rawInput: '1', isSkipped: false });
  assert.equal(blocked?.outcome, 'unavailable');
  assert.equal(blocked?.unavailableReason, 'auth_required');
  assert.equal(unauthenticatedFetchCalls, 0);

  let authorizationHeader: string | null = null;
  const authenticatedAdapter = createHttpQuestionBankAdapter({
    getAuthToken: async () => 'synthetic.jwt.token',
    fetchImpl: (async (_input: RequestInfo | URL, init?: RequestInit) => {
      authorizationHeader = new Headers(init?.headers).get('Authorization');
      return new Response(JSON.stringify({ ok: true, outcome: 'correct', verified: true, score: 1,
        normalizedValue: '1', feedback: 'Correct.', misconceptionCode: '', resolvedMisconceptionIndexes: [],
        tutorNote: '', workingSummary: '', keyTakeaway: '', correctOptionId: null, evaluatorVersion: 'test-v1', source: 'injected_store' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch,
  });
  const accepted = await authenticatedAdapter.evaluateAnswer!({ questionId: 'synthetic_question', rawInput: '1', isSkipped: false });
  assert.equal(authorizationHeader, 'Bearer synthetic.jwt.token');
  assert.equal(accepted?.outcome, 'correct');
  assert.equal(accepted?.verified, true);
});

test('question evaluation: carries only explicit task-mapped misconception rechecks', async () => {
  const question = defaultQuestionRepository.listEligibleSync({ level: 'P5', pathway: 'Standard' })[0];
  assert.ok(question, 'Expected a synthetic eligible question fixture');
  const adapter = {
    queryPublic: async () => ({ items: [], totalMatched: 0, pageSize: 0, nextCursor: null, hasMore: false, source: 'injected_store' as const }),
    evaluateAnswer: async () => ({
      outcome: 'correct' as const,
      verified: true,
      score: 1,
      normalizedValue: '1',
      feedback: 'Correct.',
      misconceptionCode: '',
      resolvedMisconceptionIndexes: [0, 1, -1, 99],
      tutorNote: '',
      workingSummary: '',
      keyTakeaway: '',
      correctOptionId: null,
      evaluatorVersion: 'test-v1',
      source: 'injected_store' as const,
    }),
  } as unknown as QuestionBankClientAdapter;
  const repository = new QuestionRepository({ adapter });
  const result = await repository.evaluateSubmittedAnswer({ question, rawInput: '1', isSkipped: false });
  assert.deepEqual(result.resolvedMisconceptionIndexes, [0, 1]);
});

test('server question-bank evaluation: only a correct mapped independent task returns opaque matching indexes', async () => {
  const corpus = getServerStaticFallbackCorpus();
  const independent = corpus.publicRecords.find((record) => {
    const confidential = corpus.confidentialById.get(record.questionId);
    return record.purpose === 'independent_check' && isQuestionEligibleForStudentDelivery(record) && Boolean(confidential?.misconceptionIds.length);
  });
  assert.ok(independent, 'Expected a synthetic independent-check task with a misconception mapping');
  const confidential = corpus.confidentialById.get(independent.questionId);
  assert.ok(confidential);
  const mappedCode = confidential.misconceptionIds[0];
  const unrelatedCode = 'synthetic_unrelated_hypothesis';

  const store = {
    sourceKind: 'injected_store' as const,
    getPublicById: async (id: string) => corpus.publicById.get(id) ?? null,
    getConfidentialById: async (id: string) => corpus.confidentialById.get(id) ?? null,
  } as unknown as QuestionBankBackingStore;
  const repository = new QuestionBankRepository({ store });

  const matched = await repository.evaluateQuestionSubmission({
    questionId: independent.questionId,
    rawInput: confidential.evaluator.canonicalAnswer,
    isSkipped: false,
    misconceptionCodesToRecheck: [mappedCode, unrelatedCode],
  });
  assert.ok(matched);
  assert.equal(matched.outcome, 'correct');
  assert.deepEqual(matched.resolvedMisconceptionIndexes, [0]);
  assert.equal(Object.hasOwn(matched, 'resolvedMisconceptionCodes'), false);

  const incorrect = await repository.evaluateQuestionSubmission({
    questionId: independent.questionId,
    rawInput: '__deliberately_incorrect_synthetic_response__',
    isSkipped: false,
    misconceptionCodesToRecheck: [mappedCode],
  });
  assert.ok(incorrect);
  assert.notEqual(incorrect.outcome, 'correct');
  assert.deepEqual(incorrect.resolvedMisconceptionIndexes, []);

  const skipped = await repository.evaluateQuestionSubmission({
    questionId: independent.questionId,
    rawInput: '',
    isSkipped: true,
    misconceptionCodesToRecheck: [mappedCode],
  });
  assert.ok(skipped);
  assert.equal(skipped.outcome, 'skipped');
  assert.deepEqual(skipped.resolvedMisconceptionIndexes, []);

  const guided = corpus.publicRecords.find((record) => {
    const mapped = corpus.confidentialById.get(record.questionId);
    return record.purpose === 'guided_practice' && isQuestionEligibleForStudentDelivery(record) && Boolean(mapped?.misconceptionIds.length);
  });
  assert.ok(guided, 'Expected a synthetic guided-practice task with a misconception mapping');
  const guidedConfidential = corpus.confidentialById.get(guided.questionId);
  assert.ok(guidedConfidential);
  const guidedResult = await repository.evaluateQuestionSubmission({
    questionId: guided.questionId,
    rawInput: guidedConfidential.evaluator.canonicalAnswer,
    isSkipped: false,
    misconceptionCodesToRecheck: guidedConfidential.misconceptionIds,
  });
  assert.ok(guidedResult);
  assert.equal(guidedResult.outcome, 'correct');
  assert.deepEqual(guidedResult.resolvedMisconceptionIndexes, []);
});

test('slp: unrelated independent success does not clear a misconception hypothesis; explicit re-check can', () => {
  let p = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p4_equiv_fractions',
    mode: 'guided',
    correct: false,
    hintsUsed: 0,
    misconceptionCode: 'fraction_denominator_addition',
    evidenceGroupId: 'misconception_observed',
  });
  assert.deepEqual(p.misconceptionTags, ['fraction_denominator_addition']);

  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p4_equiv_fractions',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'unrelated_independent_success',
  });
  assert.deepEqual(p.misconceptionTags, ['fraction_denominator_addition']);
  assert.equal(p.criteria.noUnresolvedContradiction, false);

  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p4_equiv_fractions',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    resolvesMisconceptionCodes: ['fraction_denominator_addition'],
    evidenceGroupId: 'targeted_misconception_recheck',
  });
  assert.deepEqual(p.misconceptionTags, []);
  assert.equal(p.criteria.noUnresolvedContradiction, true);
});

test('slp: longitudinal misconception re-check journey keeps evidence types separate', () => {
  const misconception = 'fraction_denominator_addition';
  let p = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p4_equiv_fractions',
    mode: 'guided',
    correct: false,
    hintsUsed: 0,
    misconceptionCode: misconception,
    evidenceGroupId: 'longitudinal_observation',
  });
  assert.deepEqual(p.misconceptionTags, [misconception]);

  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p4_equiv_fractions',
    mode: 'guided',
    correct: true,
    hintsUsed: 1,
    maxHintLevel: 1,
    evidenceGroupId: 'longitudinal_supported_practice',
  });
  assert.deepEqual(p.misconceptionTags, [misconception]);
  assert.equal(p.independentTotal, 0);

  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p4_equiv_fractions',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    resolvesMisconceptionCodes: [misconception],
    evidenceGroupId: 'longitudinal_independent_recheck',
  });
  assert.deepEqual(p.misconceptionTags, []);
  assert.equal(p.criteria.noUnresolvedContradiction, true);
  assert.equal(p.independentTotal, 1);

  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p4_equiv_fractions',
    mode: 'transfer',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'longitudinal_transfer',
  });
  assert.equal(p.transferTotal, 1);
  assert.equal(p.independentTotal, 1);

  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p4_equiv_fractions',
    mode: 'retention',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'longitudinal_retention',
  });
  assert.equal(p.retentionTotal, 1);
  assert.equal(p.transferTotal, 1);
  assert.equal(p.independentTotal, 1);
  assert.equal(p.distinctEvidenceGroups, 5);
  assert.equal(p.criteria.noUnresolvedContradiction, true);
});

test('slp: single correct diagnostic does not mark demonstrated_independently', () => {
  const p = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p1_number_bonds_10',
    mode: 'diagnostic',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'grp_diag_1',
  });
  assert.notEqual(p.status, 'demonstrated_independently');
  assert.equal(p.status, 'evidence_gathering');
  assert.equal(p.guidedTotal, 0);
  assert.equal(p.guidedCorrect, 0);
  assert.equal(p.independentTotal, 0);
});

test('slp: repeated diagnostic observations remain provisional and do not count as guided practice', () => {
  let p = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p1_number_bonds_10',
    mode: 'diagnostic',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'grp_diag_a',
  });
  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p1_number_bonds_10',
    mode: 'diagnostic',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'grp_diag_b',
  });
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
  let p = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p1_number_bonds_10',
    mode: 'diagnostic',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'grp_diag_only',
  });
  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p1_number_bonds_10',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'grp_independent_only',
  });
  const criteria = evaluateEvidenceCriteria(p);
  assert.equal(p.guidedTotal, 0);
  assert.equal(p.independentTotal, 1);
  assert.equal(criteria.varietyMet, false);
  assert.notEqual(p.status, 'demonstrated_independently');
});

test('slp: skip and invalid format never count as failure or inflate attempts', () => {
  const p1 = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p1_number_bonds_10',
    mode: 'guided',
    correct: false,
    isSkipped: true,
    hintsUsed: 0,
    evidenceGroupId: 'grp_skip',
  });
  assert.equal(p1.attempts, 0);
  assert.equal(p1.skippedCount, 1);
  assert.equal(p1.status, 'not_assessed');

  const p2 = updateObjectiveLearningState({
    existing: p1,
    objectiveId: 'p1_number_bonds_10',
    mode: 'independent',
    correct: false,
    isInvalidFormat: true,
    hintsUsed: 0,
    evidenceGroupId: 'grp_inv',
  });
  assert.equal(p2.attempts, 0);
  assert.equal(p2.skippedCount, 1);
});

test('slp: unavailable evaluator leaves the existing learning profile unchanged', () => {
  let existing = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p4_equiv_fractions',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'unavailable_baseline',
  });
  const before = structuredClone(existing);
  const after = updateObjectiveLearningState({
    existing,
    objectiveId: 'p4_equiv_fractions',
    mode: 'independent',
    correct: false,
    isUnavailable: true,
    hintsUsed: 0,
    misconceptionCode: 'unverified_error',
    evidenceGroupId: 'unavailable_attempt',
  });
  assert.deepEqual(after, before);
});

test('slp: hint-assisted independent and transfer responses remain supported evidence', () => {
  let p = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p4_equiv_fractions',
    mode: 'independent',
    correct: true,
    hintsUsed: 1,
    maxHintLevel: 1,
    evidenceGroupId: 'hinted_independent',
  });
  assert.equal(p.independentTotal, 0);
  assert.equal(p.guidedTotal, 1);
  assert.notEqual(p.status, 'demonstrated_independently');

  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p4_equiv_fractions',
    mode: 'transfer',
    correct: true,
    hintsUsed: 0,
    maxHintLevel: 1,
    evidenceGroupId: 'hinted_transfer',
  });
  assert.equal(p.transferTotal, 0);
  assert.equal(p.independentTotal, 0);
  assert.equal(p.guidedTotal, 2);
  assert.notEqual(p.status, 'demonstrated_independently');
});

test('slp: hint use records supported performance rather than independent', () => {
  const p = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p4_equiv_fractions',
    mode: 'guided',
    correct: true,
    hintsUsed: 2,
    maxHintLevel: 2,
    evidenceGroupId: 'grp_guided_1',
  });
  assert.equal(p.status, 'developing_with_support');
  assert.equal(p.guidedCorrect, 1);
  assert.equal(p.independentCorrect, 0);
  assert.equal(p.hintsUsed, 2);
});

test('slp: correlated retries sharing evidenceGroupId do not inflate distinctEvidenceGroups', () => {
  let p = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p4_equiv_fractions',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'same_family_grp',
  });
  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p4_equiv_fractions',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'same_family_grp',
  });
  assert.equal(p.attempts, 2);
  assert.equal(p.distinctEvidenceGroups, 1);
  assert.equal(evaluateEvidenceCriteria(p).sufficientEvidence, false);
  assert.notEqual(p.status, 'demonstrated_independently');
});

test('slp: mixed independent evidence blocks demonstration until consistency is restored', () => {
  let p = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'guided',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'consistency_guided',
  });
  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'consistency_independent_1',
  });
  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'independent',
    correct: false,
    hintsUsed: 0,
    evidenceGroupId: 'consistency_independent_2',
  });
  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'transfer',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'consistency_transfer',
  });
  assert.equal(evaluateEvidenceCriteria(p).consistencyMet, false);
  assert.notEqual(p.status, 'demonstrated_independently');
  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'consistency_independent_3',
  });
  assert.equal(evaluateEvidenceCriteria(p).consistencyMet, true);
  assert.equal(p.status, 'demonstrated_independently');
});

test('slp: supported practice does not revoke a prior independent demonstration', () => {
  let p = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'guided',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'preserve_guided',
  });
  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'preserve_independent',
  });
  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'transfer',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'preserve_transfer',
  });
  assert.equal(p.status, 'demonstrated_independently');

  const afterSupportedPractice = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'guided',
    correct: false,
    hintsUsed: 0,
    evidenceGroupId: 'preserve_guided_followup',
  });
  assert.equal(afterSupportedPractice.status, 'demonstrated_independently');
  assert.equal(afterSupportedPractice.hasHistoricalDemonstration, true);
});

test('slp: varied independent + transfer reaches demonstrated_independently; failed retention preserves history', () => {
  let p = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'guided',
    correct: true,
    hintsUsed: 1,
    maxHintLevel: 1,
    evidenceGroupId: 'grp_g1',
  });
  assert.equal(p.status, 'developing_with_support');

  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'grp_i1',
  });
  assert.equal(p.status, 'approaching_independent');

  p = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'transfer',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'grp_t1',
  });
  assert.equal(p.status, 'demonstrated_independently');
  assert.equal(p.hasHistoricalDemonstration, true);
  assert.ok(p.nextReviewDueAt);

  const historyLenBefore = p.stateHistory.length;
  const afterMiss = updateObjectiveLearningState({
    existing: p,
    objectiveId: 'p5s_add_sub_fractions',
    mode: 'retention',
    correct: false,
    hintsUsed: 0,
    evidenceGroupId: 'grp_r1',
  });
  assert.equal(afterMiss.status, 'retention_check_due');
  assert.equal(afterMiss.hasHistoricalDemonstration, true);
  assert.ok(afterMiss.stateHistory.length > historyLenBefore);
});

// ---------------- 5. WS06 9-Step Recommendation Pipeline ----------------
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
    existing: undefined,
    objectiveId: target.id,
    mode: 'guided',
    correct: false,
    hintsUsed: 0,
    misconceptionCode: target.commonMisconceptions[0].code,
    evidenceGroupId: 'priority_misconception_group',
  });

  const coverageFor = (objectiveId: string) => ({
    objectiveId,
    totalPublished: objectiveId === easierToServe.id ? 1 : 0,
    byPurpose: {
      diagnostic_broad: 0,
      diagnostic_targeted: 0,
      teaching: 0,
      guided_practice: 0,
      independent_check: 0,
      transfer: 0,
      retention_check: 0,
    },
    hasAnyPublished: objectiveId === easierToServe.id,
    hasGuided: false,
    hasIndependent: false,
    hasTransfer: false,
    hasRetention: false,
    questions: [],
  });
  const repository = {
    getObjectivePoolCoverageSync: (objectiveId: string) => coverageFor(objectiveId),
    selectQuestionForContextSync: ({ objectiveId }: { objectiveId: string }) => ({
      question: null,
      poolCoverage: coverageFor(objectiveId),
      usedFallbackPurpose: false,
      insufficientPoolReason: 'No reviewed student-safe question is available for this objective yet.',
    }),
  } as unknown as QuestionRepository;

  const recommendation = runRecommendationPipeline(
    { grade: target.level, pathway: target.pathway, repository },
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
  const misconceptionCode = target.commonMisconceptions[0].code;

  const guidedObservation = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: target.id,
    mode: 'guided',
    correct: false,
    hintsUsed: 0,
    misconceptionCode,
    evidenceGroupId: 'recalibration_guided_group',
  });

  const coverage = {
    objectiveId: target.id,
    totalPublished: 0,
    byPurpose: {
      diagnostic_broad: 0,
      diagnostic_targeted: 0,
      teaching: 0,
      guided_practice: 0,
      independent_check: 0,
      transfer: 0,
      retention_check: 0,
    },
    hasAnyPublished: false,
    hasGuided: false,
    hasIndependent: false,
    hasTransfer: false,
    hasRetention: false,
    questions: [],
  };
  const repository = {
    getObjectivePoolCoverageSync: () => coverage,
    selectQuestionForContextSync: () => ({
      question: null,
      poolCoverage: coverage,
      usedFallbackPurpose: false,
      insufficientPoolReason: 'Synthetic test: no published question is required to verify objective and purpose selection.',
    }),
  } as unknown as QuestionRepository;

  const before = runRecommendationPipeline(
    { grade: target.level, pathway: target.pathway, repository },
    { [target.id]: guidedObservation },
    DEFAULT_ADAPTIVE_CONFIG,
  );
  assert.equal(before.objective.id, target.id);
  assert.equal(before.ruleId, 'RULE_MISCONCEPTION_INTERVENTION');
  assert.equal(before.reasonType, 'remediation');

  const independentlyRechecked = updateObjectiveLearningState({
    existing: guidedObservation,
    objectiveId: target.id,
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    misconceptionCode: '',
    resolvesMisconceptionCodes: [misconceptionCode],
    evidenceGroupId: 'recalibration_independent_group',
  });
  assert.deepEqual(independentlyRechecked.misconceptionTags, []);
  assert.equal(independentlyRechecked.status, 'approaching_independent');

  const after = runRecommendationPipeline(
    { grade: target.level, pathway: target.pathway, repository },
    { [target.id]: independentlyRechecked },
    DEFAULT_ADAPTIVE_CONFIG,
  );
  assert.equal(after.objective.id, target.id);
  assert.equal(after.ruleId, 'RULE_TRANSFER_CHECK');
  assert.equal(after.reasonType, 'transfer_check');
});

test('pipeline: an unresolved direct prerequisite is recommended before a dependent objective', () => {
  const repo = defaultQuestionRepository;
  const target = CURRICULUM_OBJECTIVES.find((objective) =>
    objective.prerequisites.some((prerequisiteId) => {
      const prerequisite = CURRICULUM_OBJECTIVES.find((item) => item.id === prerequisiteId);
      return Boolean(
        prerequisite &&
        (prerequisite.level !== objective.level || prerequisite.pathway !== objective.pathway) &&
        repo.getObjectivePoolCoverageSync(prerequisite.id, prerequisite.level, prerequisite.pathway).hasAnyPublished &&
        repo.getObjectivePoolCoverageSync(objective.id, objective.level, objective.pathway).hasAnyPublished,
      );
    }),
  );
  assert.ok(target, 'Expected a dependent objective with published prerequisite and target questions');
  const prerequisiteId = target.prerequisites.find((id) => {
    const prerequisite = CURRICULUM_OBJECTIVES.find((item) => item.id === id);
    return Boolean(
      prerequisite &&
      (prerequisite.level !== target.level || prerequisite.pathway !== target.pathway) &&
      repo.getObjectivePoolCoverageSync(prerequisite.id, prerequisite.level, prerequisite.pathway).hasAnyPublished,
    );
  });
  assert.ok(prerequisiteId);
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
  progressMap[prerequisiteId] = {
    ...createEmptyProgress(prerequisiteId),
    status: 'evidence_gathering',
  };

  const recommendation = runRecommendationPipeline(
    { grade: target.level, pathway: target.pathway },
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

// ---------------- 6. WS03 Prerequisite DAG Cycle Detection ----------------
test('dag: CURRICULUM_OBJECTIVES has no prerequisite cycles', () => {
  const result = checkPrerequisiteCycles(CURRICULUM_OBJECTIVES);
  assert.equal(result.hasCycle, false);
  assert.deepEqual(result.cyclePath, []);
});

test('dag: injected cycle is detected with path', () => {
  const baseA = CURRICULUM_OBJECTIVES[0];
  const baseB = CURRICULUM_OBJECTIVES[1];
  const cyclic: LearningObjective[] = [
    { ...baseA, prerequisites: [baseB.id] },
    { ...baseB, prerequisites: [baseA.id] },
  ];
  const result = checkPrerequisiteCycles(cyclic);
  assert.equal(result.hasCycle, true);
  assert.ok(result.cyclePath.length >= 3);
  assert.equal(result.cyclePath[0], result.cyclePath[result.cyclePath.length - 1]);
});

// ---------------- 7. Official Oct 2025 MOE Syllabus DB & Completeness ----------------
test('syllabus: exact 92 topics across all 8 cohorts with unique IDs and valid PDF pages', () => {
  assert.equal(MOE_COHORTS.length, 8);
  assert.equal(MOE_SYLLABUS_TOPICS.length, 92);

  const ids = new Set<string>();
  const counts: Record<string, number> = {};
  for (const t of MOE_SYLLABUS_TOPICS) {
    assert.equal(ids.has(t.id), false, `Duplicate topic ID: ${t.id}`);
    ids.add(t.id);
    assert.ok(Number.isInteger(t.pdfPage) && t.pdfPage >= 31 && t.pdfPage <= 50, `Invalid pdfPage on ${t.id}: ${t.pdfPage}`);
    assert.ok(t.outcomes.length >= 1, `Topic ${t.id} has no outcomes`);
    counts[t.cohort] = (counts[t.cohort] ?? 0) + 1;

    if (t.level === 'P1' || t.level === 'P2' || t.level === 'P3' || t.level === 'P4') {
      assert.equal(t.pathway, 'Core', `P1–P4 topic ${t.id} must be Core pathway`);
    } else {
      assert.ok(
        t.pathway === 'Standard' || t.pathway === 'Foundation',
        `P5–P6 topic ${t.id} must be Standard or Foundation`,
      );
    }
  }

  assert.equal(counts.P1, 8);
  assert.equal(counts.P2, 11);
  assert.equal(counts.P3, 12);
  assert.equal(counts.P4, 15);
  assert.equal(counts.P5_Standard, 12);
  assert.equal(counts.P5_Foundation, 17);
  assert.equal(counts.P6_Standard, 8);
  assert.equal(counts.P6_Foundation, 9);
});

test('syllabus: P5 Standard has NO Statistics strand and Ratio is in P6 Standard (not P5 Standard)', () => {
  const p5sStats = MOE_SYLLABUS_TOPICS.filter(
    (t) => t.cohort === 'P5_Standard' && t.strand === 'Statistics',
  );
  assert.equal(p5sStats.length, 0);

  const p5sRatio = MOE_SYLLABUS_TOPICS.filter(
    (t) => t.cohort === 'P5_Standard' && t.subStrand.toLowerCase().includes('ratio'),
  );
  assert.equal(p5sRatio.length, 0);

  const p6sRatio = MOE_SYLLABUS_TOPICS.find((t) => t.id === 'moe25_p6s_ratio_1');
  assert.ok(p6sRatio);
  assert.equal(p6sRatio.cohort, 'P6_Standard');
  assert.equal(p6sRatio.pdfPage, 43);
});

test('syllabus: mappedObjectiveIds exist, objective IDs are unique, and completeness audit flags P5S Ratio', () => {
  const objIds = new Set<string>();
  for (const obj of CURRICULUM_OBJECTIVES) {
    assert.equal(objIds.has(obj.id), false, `Duplicate objective ID: ${obj.id}`);
    objIds.add(obj.id);
    assert.ok(obj.officialTopicId, `Objective ${obj.id} missing officialTopicId`);
  }
  // The source curriculum baseline has 94 objectives; the P6 Standard
  // question-bank integration adds eight mapped objectives (102 total).
  assert.equal(CURRICULUM_OBJECTIVES.length, 102);

  for (const topic of MOE_SYLLABUS_TOPICS) {
    for (const mappedId of topic.mappedObjectiveIds) {
      assert.equal(
        objIds.has(mappedId),
        true,
        `Topic ${topic.id} references unknown objective ${mappedId}`,
      );
    }
    const resolved = getObjectivesForSyllabusTopic(topic, CURRICULUM_OBJECTIVES);
    assert.ok(
      resolved.length >= 1,
      `Topic ${topic.id} (${topic.cohort} - ${topic.topic}) has 0 mapped instructional objectives`,
    );
  }

  for (const obj of CURRICULUM_OBJECTIVES) {
    for (const prereqId of obj.prerequisites) {
      assert.equal(
        objIds.has(prereqId),
        true,
        `Objective ${obj.id} references unknown prerequisite ${prereqId}`,
      );
    }
  }

  const rows = computeCurriculumCompleteness(CURRICULUM_OBJECTIVES, []);
  assert.equal(rows.length, 8);
  const totalExtracted = rows.reduce((sum, r) => sum + r.officialTopicsExtracted, 0);
  const totalCovered = rows.reduce((sum, r) => sum + r.topicsWithContent, 0);
  const totalGaps = rows.reduce((sum, r) => sum + r.outstandingGapTopics.length, 0);
  const totalTeaching = rows.reduce((sum, r) => sum + r.originalTeachingCompleted, 0);
  const totalPractice = rows.reduce((sum, r) => sum + r.practiceQuestionsCompleted, 0);
  const totalIndependent = rows.reduce((sum, r) => sum + r.independentVerificationCompleted, 0);
  const totalAdaptive = rows.reduce((sum, r) => sum + r.adaptiveIntegrationCompleted, 0);
  const totalReviewed = rows.reduce((sum, r) => sum + r.curriculumReviewCompleted, 0);
  assert.equal(totalExtracted, 92);
  assert.equal(totalCovered, 92);
  assert.equal(totalGaps, 0);
  assert.equal(totalTeaching, 102);
  assert.equal(totalPractice, 102);
  assert.equal(totalIndependent, 102);
  assert.equal(totalAdaptive, 102);
  assert.equal(totalReviewed, 19);

  const newlyAuthored = CURRICULUM_OBJECTIVES.filter(
    (obj) =>
      NEW_SYLLABUS_OBJECTIVES_2025.some((n) => n.id === obj.id) ||
      obj.authorId === 'platform_curriculum_author',
  );
  assert.equal(newlyAuthored.length, 78);
  const falselyValidated = newlyAuthored.filter(
    (obj) =>
      obj.initialReviewStatus === 'validated' ||
      obj.initialReviewStatus === 'approved_published',
  );
  assert.equal(falselyValidated.length, 0);

  const p5sRow = rows.find((r) => r.cohort === 'P5_Standard');
  assert.ok(p5sRow);
  assert.ok(
    p5sRow.misplacedOrDriftAlerts.some((a) => a.includes('p5s_ratio_basics') || a.toLowerCase().includes('ratio')),
    'Expected P5 Standard completeness row to flag misplaced legacy Ratio objective',
  );
});

test('syllabus: all 10 earlier Oct 2025 lessons pass deterministic math checks on canonical answers', () => {
  assert.equal(NEW_SYLLABUS_OBJECTIVES_2025.length, 10);

  for (const obj of NEW_SYLLABUS_OBJECTIVES_2025) {
    const items = [
      ...obj.guidedItems,
      ...obj.independentItems,
      ...(obj.transferItem ? [obj.transferItem] : []),
      ...(obj.retentionItem ? [obj.retentionItem] : []),
    ];
    assert.ok(items.length >= 4, `Expected at least 4 items on ${obj.id}`);

    for (const item of items) {
      const answerToTest = item.evaluator.canonicalAnswer;
      const res = evaluateDeterministicAnswer(answerToTest, item.evaluator);
      assert.equal(
        res.outcome,
        'correct',
        `Math check failed for ${obj.id} / ${item.id} (key=${answerToTest}): got ${res.outcome}`,
      );
      assert.equal(res.score, 1, `Expected score 1 for ${obj.id} / ${item.id}`);
      assert.ok(item.hintLadder.L0 && item.hintLadder.L1 && item.hintLadder.L2 && item.hintLadder.L3 && item.hintLadder.L4);
    }
  }
});

test('syllabus: all 68 new batch lessons meet the 15-point instructional package standard and pass deterministic marking', () => {
  const batchLessons = CURRICULUM_OBJECTIVES.filter(
    (obj) => obj.authorId === 'platform_curriculum_author',
  );
  assert.equal(batchLessons.length, 68);

  const draftMarkerRe = /WAIT:|Better:|Let us keep it unambiguous|TODO|FIXME/;
  for (const obj of batchLessons) {
    assert.ok(obj.officialSyllabusRef && obj.officialTopicId, `Missing syllabus ref on ${obj.id}`);
    assert.ok(
      typeof obj.officialPdfPage === 'number' && obj.officialPdfPage >= 31 && obj.officialPdfPage <= 50,
      `Invalid officialPdfPage on ${obj.id}: ${obj.officialPdfPage}`,
    );
    assert.ok(obj.conceptSteps.length >= 2, `Expected >=2 conceptSteps on ${obj.id}`);
    assert.ok(obj.workedExample.steps.length >= 1, `Expected workedExample steps on ${obj.id}`);
    assert.ok(obj.visual, `Missing visual on ${obj.id}`);
    assert.ok(obj.commonMisconceptions.length >= 1, `Missing misconceptions on ${obj.id}`);
    assert.ok(obj.guidedItems.length >= 2, `Expected >=2 guidedItems on ${obj.id}`);
    assert.ok(obj.independentItems.length >= 1, `Expected >=1 independentItem on ${obj.id}`);
    assert.ok(obj.transferItem, `Missing transferItem on ${obj.id}`);
    assert.ok(obj.retentionItem, `Missing retentionItem on ${obj.id}`);
    assert.ok(obj.slpDimensions.length >= 1, `Missing slpDimensions on ${obj.id}`);
    assert.ok(obj.knowledgeComponents.length >= 1, `Missing knowledgeComponents on ${obj.id}`);
    assert.ok(obj.skills.length >= 1, `Missing skills on ${obj.id}`);
    assert.ok(obj.difficultyVector, `Missing difficultyVector on ${obj.id}`);
    assert.equal(obj.initialReviewStatus, 'in_review', `New lesson ${obj.id} must stay in_review pending human QA`);

    const items = [
      ...obj.guidedItems,
      ...obj.independentItems,
      obj.transferItem,
      obj.retentionItem,
    ];
    for (const item of items) {
      assert.equal(draftMarkerRe.test(item.prompt), false, `Draft marker in prompt of ${item.id}`);
      assert.ok(item.hintLadder.L0 && item.hintLadder.L1 && item.hintLadder.L2 && item.hintLadder.L3 && item.hintLadder.L4, `Incomplete hint ladder on ${item.id}`);
      for (const lvl of ['L0', 'L1', 'L2', 'L3', 'L4'] as const) {
        assert.equal(draftMarkerRe.test(item.hintLadder[lvl]), false, `Draft marker in ${item.id} ${lvl}`);
      }
      assert.ok(item.solutionSummary, `Missing solutionSummary on ${item.id}`);
      const res = evaluateDeterministicAnswer(item.evaluator.canonicalAnswer, item.evaluator);
      assert.equal(
        res.outcome,
        'correct',
        `Math check failed for ${obj.id} / ${item.id} (key=${item.evaluator.canonicalAnswer}): got ${res.outcome}`,
      );
      assert.equal(res.score, 1, `Expected score 1 for ${obj.id} / ${item.id}`);
    }
  }
});

test('syllabus: embedded curriculum objectives pass deterministic math checks on canonical answers', () => {
  for (const obj of CURRICULUM_OBJECTIVES) {
    // P6 bank-backed objectives intentionally keep their full question pools in
    // the separate generated question-bank records, not duplicated on the objective.
    if (obj.id.startsWith('p6s_bank_')) continue;
    const items = [
      ...obj.guidedItems,
      ...obj.independentItems,
      ...(obj.transferItem ? [obj.transferItem] : []),
      ...(obj.retentionItem ? [obj.retentionItem] : []),
    ];
    assert.ok(items.length >= 1, `Objective ${obj.id} has no items`);
    for (const item of items) {
      const res = evaluateDeterministicAnswer(item.evaluator.canonicalAnswer, item.evaluator);
      assert.equal(
        res.outcome,
        'correct',
        `Math check failed for ${obj.id} / ${item.id} (key=${item.evaluator.canonicalAnswer}): got ${res.outcome}`,
      );
      assert.equal(res.score, 1, `Expected score 1 for ${obj.id} / ${item.id}`);
    }
  }
});

test('session recovery: diagnostic resumes the exact question IDs and order', async () => {
  const eligible = defaultQuestionRepository.listEligibleSync();
  assert.ok(eligible.length >= 2, 'Expected at least two published fallback questions');
  const selected = eligible.slice(0, 2);
  const refs = selected.map((question, index) => ({
    questionId: question.questionId,
    taskVersionId: question.taskVersionId,
    objectiveId: question.objectiveId,
    stage: index === 0 ? 'broad' as const : 'targeted' as const,
  }));
  const mockRepository = {
    listEligibleSync: ({ objectiveId }: { objectiveId?: string }) =>
      eligible.filter((question) => question.objectiveId === objectiveId),
  } as unknown as QuestionRepositoryType;

  const restored = await restoreDiagnosticItems(
    refs,
    selected[0].level,
    selected[0].pathway,
    mockRepository,
  );
  assert.ok(restored);
  assert.deepEqual(
    restored.map((task) => task.question.questionId),
    refs.map((ref) => ref.questionId),
  );
  assert.deepEqual(restored.map((task) => task.stage), ['broad', 'targeted']);
});

test('session recovery: diagnostic refuses a changed task version instead of substituting a question', async () => {
  const eligible = defaultQuestionRepository.listEligibleSync();
  const question = eligible[0];
  const mockRepository = {
    listEligibleSync: ({ objectiveId }: { objectiveId?: string }) =>
      eligible.filter((item) => item.objectiveId === objectiveId),
  } as unknown as QuestionRepositoryType;
  const restored = await restoreDiagnosticItems(
    [{
      questionId: question.questionId,
      taskVersionId: 'deliberately-wrong-version',
      objectiveId: question.objectiveId,
      stage: 'broad',
    }],
    question.level,
    question.pathway,
    mockRepository,
  );
  assert.equal(restored, null);
});

test('skip remains neutral when the remote answer evaluator is unavailable', async () => {
  let evaluatorCalled = false;
  const adapter = {
    queryPublic: async () => ({
      items: [],
      totalMatched: 0,
      pageSize: 50,
      nextCursor: null,
      hasMore: false,
      source: 'firestore' as const,
    }),
    evaluateAnswer: async () => {
      evaluatorCalled = true;
      return {
        outcome: 'unavailable' as const,
        verified: false,
        unavailableReason: 'endpoint_unavailable' as const,
        score: 0,
        normalizedValue: '',
        feedback: 'Answer checking is temporarily unavailable.',
        misconceptionCode: '',
        tutorNote: '',
        workingSummary: '',
        keyTakeaway: '',
        correctOptionId: null,
        evaluatorVersion: 'unavailable',
        source: 'unavailable' as const,
      };
    },
  } as unknown as QuestionBankClientAdapter;
  const repository = new QuestionRepository({ adapter });
  const question = defaultQuestionRepository.listEligibleSync()[0];
  const result = await repository.evaluateSubmittedAnswer({
    question,
    rawInput: '',
    isSkipped: true,
  });
  assert.equal(result.outcome, 'skipped');
  assert.equal(result.verified, true);
  assert.equal(result.evaluatorVersion, 'skip-neutral-v1');
  assert.equal(evaluatorCalled, false);
});

test('session recovery: legacy diagnostic snapshots without exact task references are not restored', async () => {
  const restored = await restoreDiagnosticItems(
    undefined,
    'P5',
    'Standard',
    defaultQuestionRepository,
  );
  assert.equal(restored, null);
});

await Promise.all(pendingTests);
console.log(`\nALL ${passed} VERIFICATION CHECKS PASSED.`);
