import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { createServerApp } from '../server/app';
import { loadServerEnv } from '../server/lib/env';
import type { ServerUserRole } from '../server/lib/firebaseAdmin';
import { prepareQuestionBankMigrationData } from '../server/lib/questionBankMigration';
import { getServerStaticFallbackCorpus } from '../server/lib/questionBankStaticFallback';
import {
  FirestoreQuestionBankStore,
  InMemoryQuestionBankStore,
  QuestionBankRepository,
  QUESTION_BANK_COLLECTIONS,
} from '../server/lib/questionBankRepository';
import { createAuthMiddleware } from '../server/middleware/auth';
import { getObjectiveById } from '../src/data/curriculum';
import { DEFAULT_ADAPTIVE_CONFIG } from '../src/data/syntheticSeeds';
import {
  build6LayerEvidenceBundle,
  runRecommendationPipeline,
  selectDiagnosticItems,
  updateObjectiveLearningState,
} from '../src/lib/adaptiveEngine';
import {
  QUARANTINED_QUESTION_IDS,
  getStaticFallbackPublicRecords,
  isQuestionEligibleForStudentDelivery,
} from '../src/lib/questionBankPolicy';
import {
  QuestionRepository,
  toEvidencePracticeItemShell,
  toStudentDeliveredQuestion,
} from '../src/lib/questionRepository';
import type { DifficultyVector, ObjectiveProgressRecord } from '../src/types/domain';
import type {
  DifficultyBand,
  PublicQuestionRecord,
  QuestionBankQueryFilter,
} from '../src/types/questionBank';

const TEST_ENV = loadServerEnv({
  PORT: '3000',
  NODE_ENV: 'test',
  APP_URL: 'https://allowed.example.com',
  FIREBASE_PROJECT_ID: 'magnificent-era-14flp',
  FIREBASE_DATABASE_ID: 'ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48',
  FIREBASE_USE_ADC: 'false',
});

async function withServer(
  app: ReturnType<typeof createServerApp>,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

function makeSampleDifficulty(band: DifficultyBand): DifficultyVector {
  const val = band === 'foundational' ? 1 : band === 'standard' ? 2 : 3;
  return {
    numberComplexity: val,
    steps: val,
    abstraction: val,
    representation: val,
    contextFamiliarity: val,
    reasoningDemand: val,
    languageLoad: val,
    scaffolding: val,
    transferDemand: val,
  };
}

function makeCustomPublicQuestion(
  overrides: Partial<PublicQuestionRecord> & { questionId: string },
): PublicQuestionRecord {
  const baseList = getStaticFallbackPublicRecords();
  const template = structuredClone(baseList[0]);
  return {
    ...template,
    ...overrides,
    legacyItemId: overrides.legacyItemId ?? overrides.questionId,
    taskVersionId: overrides.taskVersionId ?? `tv_${overrides.questionId}`,
    variantFamilyId: overrides.variantFamilyId ?? `vf_${overrides.questionId}`,
    publicationStatus: overrides.publicationStatus ?? 'published',
    quarantineStatus: overrides.quarantineStatus ?? 'none',
    isActive: overrides.isActive ?? true,
    requiresHumanReview: overrides.requiresHumanReview ?? false,
  };
}

function buildMockFirestoreFromMemory(memStore: InMemoryQuestionBankStore) {
  const makeQuery = (
    collectionName: string,
    state: { filters: Array<{ field: string; value: unknown }>; limitCount?: number; cursor?: string },
  ) => ({
    where(field: string, _op: string, value: unknown) {
      return makeQuery(collectionName, {
        ...state,
        filters: [...state.filters, { field, value }],
      });
    },
    orderBy(_field: string, _dir: string) {
      return makeQuery(collectionName, state);
    },
    limit(n: number) {
      return makeQuery(collectionName, { ...state, limitCount: n });
    },
    startAfter(cursor: string) {
      return makeQuery(collectionName, { ...state, cursor });
    },
    doc(docId: string) {
      return {
        async get() {
          if (collectionName === QUESTION_BANK_COLLECTIONS.public) {
            const rawMap = (memStore as unknown as { publicMap: Map<string, PublicQuestionRecord> }).publicMap;
            const rec = rawMap.get(docId);
            return { exists: Boolean(rec), id: docId, data: () => (rec ? structuredClone(rec) : undefined) };
          }
          if (collectionName === QUESTION_BANK_COLLECTIONS.confidential) {
            const rec = await memStore.getConfidentialById(docId);
            return { exists: Boolean(rec), id: docId, data: () => rec };
          }
          return { exists: false, id: docId, data: () => undefined };
        },
      };
    },
    async get() {
      if (collectionName !== QUESTION_BANK_COLLECTIONS.public) {
        return { empty: true, docs: [] };
      }
      const rawMap = (memStore as unknown as { publicMap: Map<string, PublicQuestionRecord> }).publicMap;
      const allSorted = Array.from(rawMap.values())
        .filter((doc) =>
          state.filters.every((f) => (doc as unknown as Record<string, unknown>)[f.field] === f.value),
        )
        .sort((a, b) => a.questionId.localeCompare(b.questionId));
      const afterCursor = state.cursor
        ? allSorted.filter((d) => d.questionId > state.cursor!)
        : allSorted;
      const matched = afterCursor.slice(0, state.limitCount ?? 50);
      return {
        empty: matched.length === 0,
        docs: matched.map((d) => ({
          id: d.questionId,
          data: () => structuredClone(d),
          get: (field: string) => (d as unknown as Record<string, unknown>)[field],
        })),
      };
    },
  });

  return {
    collection(collectionName: string) {
      return makeQuery(collectionName, { filters: [] });
    },
  };
}

// 1. Repository-driven retrieval & 2. Cohort/pathway filtering
test('1-2. repository retrieves student-safe published questions and enforces cohort/pathway isolation', async () => {
  const repo = new QuestionRepository();
  const p5s = await repo.retrievePublishedQuestions({ cohort: 'P5_Standard', limit: 50 });
  assert.equal(p5s.source, 'static_fallback');
  assert.equal(p5s.items.length, 8);
  for (const q of p5s.items) {
    assert.equal(q.cohort, 'P5_Standard');
    assert.equal(q.level, 'P5');
    assert.equal(q.pathway, 'Standard');
  }

  const p5f = await repo.retrievePublishedQuestions({ cohort: 'P5_Foundation', limit: 50 });
  assert.equal(p5f.items.length, 4);
  assert.ok(p5f.items.every((q) => q.cohort === 'P5_Foundation' && q.pathway === 'Foundation'));

  // P6 generated questions are intentionally server-only and delivered through the API/repository.
  const serverRepo = new QuestionBankRepository({ env: TEST_ENV });
  const p6s = await serverRepo.queryPublicQuestions({ cohort: 'P6_Standard', limit: 50 }, false);
  assert.ok(p6s.items.length > 0);
  assert.ok(p6s.items.length <= 50);
  assert.ok(p6s.items.every((q) => q.cohort === 'P6_Standard' && q.level === 'P6' && q.pathway === 'Standard'));
  assert.ok(p6s.items.every((q) => getObjectiveById(q.objectiveId)));
});

// 3. Objective & prerequisite filtering & 4. Learning purpose filtering
test('3-4. repository supports objective, prerequisite-aware, and learning-purpose filtering', async () => {
  const repo = new QuestionRepository();

  // p6s_algebra_intro has prerequisites in CURRICULUM_OBJECTIVES
  const targetObj = getObjectiveById('p6s_algebra_intro');
  assert.ok(targetObj);
  const prereqRes = await repo.retrievePublishedQuestions({
    prerequisiteOfObjectiveId: 'p6s_algebra_intro',
    limit: 50,
  });
  for (const q of prereqRes.items) {
    assert.ok(targetObj.prerequisites.includes(q.objectiveId));
  }

  const guidedOnly = await repo.retrievePublishedQuestions({
    objectiveId: 'p1_number_bonds_10',
    purpose: 'guided_practice',
  });
  assert.equal(guidedOnly.items.length, 1);
  assert.equal(guidedOnly.items[0].purpose, 'guided_practice');

  const transferOnly = await repo.retrievePublishedQuestions({
    objectiveId: 'p3_equiv_fractions',
    purpose: 'transfer',
  });
  assert.equal(transferOnly.items.length, 1);
  assert.equal(transferOnly.items[0].isTransferVariant, true);
});

test('async question selection and coverage query each practice purpose in the server-only corpus', async () => {
  const base = getStaticFallbackPublicRecords()[0];
  assert.ok(base);
  const objectiveId = 'p1_number_bonds_10';
  const purposes = ['guided_practice', 'independent_check', 'transfer', 'retention_check'] as const;
  const records = purposes.map((purpose) => makeCustomPublicQuestion({
    ...structuredClone(base),
    questionId: `purpose_query_${purpose}`,
    legacyItemId: `purpose_query_${purpose}`,
    objectiveId,
    objectiveTitle: 'Number Bonds to 10',
    objectiveCode: 'P1-NB-10',
    level: 'P1',
    pathway: 'Core',
    cohort: 'P1',
    purpose,
    publicationStatus: 'published',
    isActive: true,
    quarantineStatus: 'none',
  }));
  const observedPurposes: string[] = [];
  const repository = new QuestionRepository({
    adapter: {
      async queryPublic(filter) {
        assert.equal(filter.objectiveId, objectiveId);
        const purpose = filter.purpose;
        assert.ok(purpose, 'Server query must constrain every page to a pedagogical purpose.');
        observedPurposes.push(purpose);
        const items = records.filter((record) => record.purpose === purpose);
        return {
          items,
          totalMatched: items.length,
          pageSize: 50,
          nextCursor: null,
          hasMore: false,
          source: 'firestore',
        };
      },
    },
  });

  const coverage = await repository.getObjectivePoolCoverage(objectiveId, 'P1', 'Core');
  assert.deepEqual([...observedPurposes].sort(), [...purposes].sort());
  assert.equal(coverage.totalPublished, 4);
  assert.equal(coverage.hasGuided, true);
  assert.equal(coverage.hasIndependent, true);
  assert.equal(coverage.hasTransfer, true);
  assert.equal(coverage.hasRetention, true);
  assert.deepEqual(
    purposes.map((purpose) => coverage.byPurpose[purpose]),
    [1, 1, 1, 1],
  );

  observedPurposes.length = 0;
  const transfer = await repository.selectQuestionForContext({
    level: 'P1',
    pathway: 'Core',
    objectiveId,
    desiredPurpose: 'transfer',
    allowPurposeFallback: false,
  });
  assert.deepEqual([...observedPurposes].sort(), [...purposes].sort());
  assert.equal(transfer.question?.purpose, 'transfer');
  assert.equal(transfer.question?.questionId, 'purpose_query_transfer');

  observedPurposes.length = 0;
  const guided = await repository.selectQuestionForContext({
    level: 'P1',
    pathway: 'Core',
    objectiveId,
    desiredPurpose: 'guided_practice',
    allowPurposeFallback: true,
  });
  assert.deepEqual([...observedPurposes].sort(), [...purposes].sort());
  assert.equal(guided.question?.purpose, 'guided_practice');
  assert.equal(guided.poolCoverage.totalPublished, 4);
});

// 5. Difficulty-sensitive selection & 6. Variety / duplicate avoidance & 7. Prior exposure
test('5-7. selection adapts to difficulty band, format/variant variety, and avoids prior exposure', async () => {
  const f1 = makeCustomPublicQuestion({
    questionId: 'p1_nb_var_foundational',
    objectiveId: 'p1_number_bonds_10',
    cohort: 'P1',
    level: 'P1',
    pathway: 'Core',
    purpose: 'guided_practice',
    format: 'single_choice',
    variantFamilyId: 'vf_p1_f',
    difficulty: makeSampleDifficulty('foundational'),
    difficultyBand: 'foundational',
    difficultyMean: 1.0,
  });
  const s1 = makeCustomPublicQuestion({
    questionId: 'p1_nb_var_standard',
    objectiveId: 'p1_number_bonds_10',
    cohort: 'P1',
    level: 'P1',
    pathway: 'Core',
    purpose: 'guided_practice',
    format: 'numeric_input',
    variantFamilyId: 'vf_p1_s',
    difficulty: makeSampleDifficulty('standard'),
    difficultyBand: 'standard',
    difficultyMean: 2.0,
  });
  const st1 = makeCustomPublicQuestion({
    questionId: 'p1_nb_var_stretch',
    objectiveId: 'p1_number_bonds_10',
    cohort: 'P1',
    level: 'P1',
    pathway: 'Core',
    purpose: 'guided_practice',
    format: 'fraction_input',
    variantFamilyId: 'vf_p1_st',
    difficulty: makeSampleDifficulty('stretch'),
    difficultyBand: 'stretch',
    difficultyMean: 3.0,
  });

  const adapterRepo = new QuestionRepository({
    adapter: {
      async queryPublic(filter: QuestionBankQueryFilter) {
        const all = [f1, s1, st1].filter((q) => (!filter.objectiveId || q.objectiveId === filter.objectiveId));
        return { items: all, totalMatched: all.length, pageSize: 50, nextCursor: null, hasMore: false, source: 'injected_store' };
      },
    },
  });

  // Unassessed learner gets foundational first
  const pick1 = await adapterRepo.selectQuestionForContext({
    level: 'P1',
    pathway: 'Core',
    objectiveId: 'p1_number_bonds_10',
    desiredPurpose: 'guided_practice',
  });
  assert.equal(pick1.question?.questionId, 'p1_nb_var_foundational');

  // Approaching-independent learner with independent success gets stretch/standard and avoids exposed ID + recent format/family
  const pick2 = await adapterRepo.selectQuestionForContext({
    level: 'P1',
    pathway: 'Core',
    objectiveId: 'p1_number_bonds_10',
    desiredPurpose: 'guided_practice',
    preferredDifficultyBand: 'stretch',
    exposedQuestionIds: ['p1_nb_var_foundational'],
    recentVariantFamilies: ['vf_p1_s'],
    recentFormats: ['single_choice', 'numeric_input'],
  });
  assert.equal(pick2.question?.questionId, 'p1_nb_var_stretch');

  // When all options are exposed, selection falls back deterministically rather than crashing
  const pickAllExposed = await adapterRepo.selectQuestionForContext({
    level: 'P1',
    pathway: 'Core',
    objectiveId: 'p1_number_bonds_10',
    desiredPurpose: 'guided_practice',
    exposedQuestionIds: ['p1_nb_var_foundational', 'p1_nb_var_standard', 'p1_nb_var_stretch'],
  });
  assert.ok(pickAllExposed.question);
});

// 8. Transfer and retention selection
test('8. adaptive pipeline routes approaching_independent to transfer and retention_check_due to retention', () => {
  const progressApproaching: Record<string, ObjectiveProgressRecord> = {
    p1_number_bonds_10: {
      objectiveId: 'p1_number_bonds_10',
      status: 'approaching_independent',
      attempts: 2,
      distinctEvidenceGroups: 2,
      guidedCorrect: 1,
      guidedTotal: 1,
      independentCorrect: 1,
      independentTotal: 1,
      transferCorrect: 0,
      transferTotal: 0,
      retentionCorrect: 0,
      retentionTotal: 0,
      skippedCount: 0,
      hintsUsed: 0,
      maxHintLevelUsed: 0,
      confidence: 'moderate',
      misconceptionTags: [],
      criteria: {
        sufficientEvidence: true,
        independenceMet: true,
        varietyMet: true,
        coverageMet: true,
        consistencyMet: true,
        transferMet: false,
        noUnresolvedContradiction: true,
      },
      evidenceGroupIds: ['g1', 'g2'],
      hasHistoricalDemonstration: false,
      lastObservedAt: new Date().toISOString(),
      stateHistory: [],
      updatedAt: new Date().toISOString(),
    },
  };

  const transferRec = runRecommendationPipeline(
    { grade: 'P1', pathway: 'Core', elapsedMinutes: 5 },
    progressApproaching,
    DEFAULT_ADAPTIVE_CONFIG,
  );
  assert.equal(transferRec.reasonType, 'transfer_check');
  assert.equal(transferRec.selectedQuestion?.purpose, 'transfer');
  assert.equal(transferRec.selectedQuestion?.objectiveId, 'p1_number_bonds_10');

  const progressRetention: Record<string, ObjectiveProgressRecord> = {
    ...progressApproaching,
    p1_number_bonds_10: {
      ...progressApproaching.p1_number_bonds_10,
      status: 'retention_check_due',
      hasHistoricalDemonstration: true,
    },
  };
  const retentionRec = runRecommendationPipeline(
    { grade: 'P1', pathway: 'Core', elapsedMinutes: 5 },
    progressRetention,
    DEFAULT_ADAPTIVE_CONFIG,
  );
  assert.equal(retentionRec.reasonType, 'retention_check');
  assert.equal(retentionRec.selectedQuestion?.purpose, 'retention_check');
});

// 9. Enforcement across ALL THREE retrieval paths (Firestore simulator, InMemoryStore, static fallback)
test('9. all 3 retrieval paths enforce published + active + non-quarantined even on tampered records', async () => {
  const { bundles, workedExamples, report } = prepareQuestionBankMigrationData({
    targetFirebaseProjectId: TEST_ENV.firebaseProjectId,
    targetFirestoreDatabaseId: TEST_ENV.firebaseDatabaseId,
  });
  const memStore = new InMemoryQuestionBankStore();
  await memStore.upsertBundlesIdempotent({ bundles, workedExamples, report });

  // Inject tampered published=true, isActive=true directly on quarantined records in publicMap
  const rawMap = (memStore as unknown as { publicMap: Map<string, PublicQuestionRecord> }).publicMap;
  for (const tamperedId of ['p4_ang_g1', 'p5s_rat_g1', 'p3_rf_i1']) {
    const orig = rawMap.get(tamperedId)!;
    rawMap.set(tamperedId, {
      ...orig,
      publicationStatus: 'published',
      isActive: true,
      // Keep p4_ang_g1 as 'none' intentionally in tampering simulation to verify static QUARANTINED_QUESTION_IDS policy guard too!
      quarantineStatus: tamperedId === 'p4_ang_g1' ? 'none' : orig.quarantineStatus,
    });
  }

  const serverRepoMem = new QuestionBankRepository({ store: memStore });
  const mockDb = buildMockFirestoreFromMemory(memStore);
  const firestoreStore = new FirestoreQuestionBankStore(mockDb as never);
  const serverRepoFs = new QuestionBankRepository({ store: firestoreStore });
  const serverRepoStatic = new QuestionBankRepository({ env: TEST_ENV });

  for (const [label, sRepo] of [
    ['in_memory', serverRepoMem],
    ['firestore_mock', serverRepoFs],
    ['static_fallback', serverRepoStatic],
  ] as const) {
    // Querying all published items MUST NOT return any quarantined ID or unpublished record
    const allPublished: PublicQuestionRecord[] = [];
    let cursor: string | null = null;
    const expectedTotal = label === 'static_fallback'
      ? getServerStaticFallbackCorpus().publicRecords.filter((question) => isQuestionEligibleForStudentDelivery(question)).length
      : 43;
    let pageCount = 0;
    while (true) {
      const page = await sRepo.queryPublicQuestions({ limit: 50, cursor }, false);
      allPublished.push(...page.items);
      pageCount += 1;
      if (!page.hasMore) break;
      assert.ok(page.nextCursor, `${label} must provide a cursor while more results exist`);
      assert.notEqual(page.nextCursor, cursor, `${label} cursor must advance`);
      cursor = page.nextCursor;
      assert.ok(pageCount <= 1000, `${label} pagination exceeded the safety bound`);
    }

    assert.equal(allPublished.length, expectedTotal, `${label} must return the complete published result set across all pages`);
    for (const q of allPublished) {
      assert.equal(q.publicationStatus, 'published', `${label}:${q.questionId}`);
      assert.equal(q.isActive, true, `${label}:${q.questionId}`);
      assert.equal(q.quarantineStatus, 'none', `${label}:${q.questionId}`);
      assert.equal(QUARANTINED_QUESTION_IDS.has(q.questionId), false, `${label}:${q.questionId}`);
    }

    for (const qId of ['p4_ang_g1', 'p5s_rat_g1', 'p3_rf_i1']) {
      const lookup = await sRepo.getPublicQuestionById(qId, false);
      assert.equal(lookup.item, null, `${label} must block direct lookup for quarantined ${qId}`);
    }
  }

  // Client QuestionRepository double-guard check against adversarial upstream adapter
  const clientRepo = new QuestionRepository({
    adapter: {
      async queryPublic() {
        const tampered = makeCustomPublicQuestion({
          questionId: 'p4_ang_g1',
          publicationStatus: 'published',
          isActive: true,
          quarantineStatus: 'none',
        });
        const unpublished = makeCustomPublicQuestion({
          questionId: 'fake_unpub',
          publicationStatus: 'unpublished_draft',
          isActive: false,
        });
        const safe = getStaticFallbackPublicRecords()[0];
        return {
          items: [tampered, unpublished, safe],
          totalMatched: 3,
          pageSize: 50,
          nextCursor: null,
          hasMore: false,
          source: 'firestore',
        };
      },
    },
  });

  const delivered = await clientRepo.retrievePublishedQuestions({ limit: 50 });
  assert.equal(delivered.items.length, 1);
  assert.equal(delivered.items[0].questionId, getStaticFallbackPublicRecords()[0].questionId);
});

// 10. Static fallback when Firebase Admin is unavailable / published bank is empty
test('10. client repository falls back cleanly to enforced static curriculum when backend is unavailable or empty', async () => {
  const unavailableRepo = new QuestionRepository({
    adapter: {
      async queryPublic() {
        throw new Error('FIREBASE_ADMIN_UNAVAILABLE');
      },
    },
  });
  const res = await unavailableRepo.retrievePublishedQuestions({ cohort: 'P4', limit: 50 });
  assert.equal(res.source, 'static_fallback');
  assert.equal(res.items.length, 7); // P4 has 4 unlike_fractions + 3 angles_turns (p4_ang_g1 quarantined)
  assert.ok(!res.items.some((q) => q.questionId === 'p4_ang_g1'));
  assert.ok(res.items.every((q) => q.level === 'P4'));
});

// 11. Missing or insufficient question pools handled gracefully
test('11. handles P6_Foundation (0 published), p4_angles_turns (0 published guided), and in_review objectives gracefully', async () => {
  const repo = new QuestionRepository();

  // P6_Foundation has 0 published objectives
  const p6fDiag = selectDiagnosticItems('P6', 'Foundation', {}, 3, { repository: repo });
  assert.equal(p6fDiag.length, 0);

  const p6fRec = runRecommendationPipeline(
    { grade: 'P6', pathway: 'Foundation', elapsedMinutes: 5, repository: repo },
    {},
    DEFAULT_ADAPTIVE_CONFIG,
  );
  assert.equal(p6fRec.selectedQuestion, undefined);
  assert.equal(p6fRec.poolAvailability?.hasPublishedTasks, false);
  assert.ok(p6fRec.studentRationale.length > 0);
  assert.equal(p6fRec.studentRationale.toLowerCase().includes('quarantine'), false);

  // p4_angles_turns has 0 published guided items (p4_ang_g1 is quarantined), but 3 others
  const strictGuided = await repo.selectQuestionForContext({
    level: 'P4',
    pathway: 'Core',
    objectiveId: 'p4_angles_turns',
    desiredPurpose: 'guided_practice',
    allowPurposeFallback: false,
  });
  assert.equal(strictGuided.question, null);
  assert.equal(strictGuided.poolCoverage.hasGuided, false);
  assert.equal(strictGuided.poolCoverage.hasIndependent, true);
  assert.equal(strictGuided.poolCoverage.totalPublished, 3);
});

// 12. Evidence provenance preservation + client refusal without server evaluation adapter
test('12. 6-layer evidence bundle preserves full delivery provenance via server evaluation and refuses local evaluation without server adapter', async () => {
  const offlineRepo = new QuestionRepository();
  const backendRepo = new QuestionBankRepository({ env: TEST_ENV });
  const serverRepo = new QuestionRepository({
    adapter: {
      async queryPublic(filter) {
        return backendRepo.queryPublicQuestions(filter, false);
      },
      async evaluateAnswer({ questionId, rawInput, isSkipped }) {
        const res = await backendRepo.evaluateQuestionSubmission({
          questionId,
          rawInput,
          isSkipped,
          allowUnpublished: false,
        });
        if (!res) return null;
        return {
          outcome: res.outcome,
          verified: true,
          score: res.score,
          normalizedValue: res.normalizedValue,
          feedback: res.feedback,
          misconceptionCode: res.misconceptionCode,
          tutorNote: res.tutorNote,
          workingSummary: res.workingSummary,
          keyTakeaway: res.keyTakeaway,
          correctOptionId: res.correctOptionId,
          evaluatorVersion: res.evaluatorVersion,
          source: res.source,
        };
      },
    },
  });

  const sel = await serverRepo.selectQuestionForContext({
    level: 'P1',
    pathway: 'Core',
    objectiveId: 'p1_number_bonds_10',
    desiredPurpose: 'independent_check',
  });
  assert.ok(sel.question);
  const dq = sel.question;

  // Browser without server adapter MUST refuse local answer evaluation
  const blockedEval = await offlineRepo.evaluateSubmittedAnswer({
    question: dq,
    rawInput: '2',
    isSkipped: false,
  });
  assert.equal(blockedEval.outcome, 'unavailable');
  assert.equal(blockedEval.verified, false);
  assert.equal(blockedEval.correctOptionId, null);

  // Server-backed adapter evaluates authoritatively
  const evalOut = await serverRepo.evaluateSubmittedAnswer({
    question: dq,
    rawInput: '2',
    isSkipped: false,
  });
  assert.equal(evalOut.outcome, 'correct');
  assert.equal(evalOut.verified, true);

  const bundle = build6LayerEvidenceBundle({
    sessionId: 'sess_prov_1',
    idempotencyKey: 'idem_prov_1',
    objectiveId: dq.objectiveId,
    item: toEvidencePracticeItemShell(dq, evalOut.evaluatorVersion),
    deliveredQuestion: dq,
    mode: 'independent',
    rawInput: '2',
    outcome: evalOut.outcome,
    score: evalOut.score,
    normalizedValue: evalOut.normalizedValue,
    feedback: evalOut.feedback,
    isSkipped: false,
    isInvalidFormat: false,
    hintsUsed: 0,
    hintLevelUsed: 0,
    retries: 2,
    deliveredAt: dq.deliveredAt,
    evaluatorVersion: evalOut.evaluatorVersion,
    misconceptionCode: evalOut.misconceptionCode,
    ruleVersion: DEFAULT_ADAPTIVE_CONFIG.slpAlgorithmVersion,
  });

  assert.equal(bundle.response.questionId, dq.questionId);
  assert.equal(bundle.response.questionVersion, dq.questionVersion);
  assert.equal(bundle.response.officialTopicId, dq.officialTopicId);
  assert.equal(bundle.response.cohort, dq.cohort);
  assert.deepEqual(bundle.response.difficulty, dq.difficulty);
  assert.equal(bundle.response.difficultyVersion, dq.difficultyVersion);
  assert.equal(bundle.response.deliveredAt, dq.deliveredAt);
  assert.equal(bundle.response.retries, 2);

  assert.equal(bundle.evidence.questionId, dq.questionId);
  assert.equal(bundle.evidence.purpose, 'independent_check');
  assert.equal(bundle.evidence.variantFamilyId, dq.variantFamilyId);
  assert.equal(bundle.evidence.evidenceGroupId, `sess_prov_1:${dq.variantFamilyId}`);
  assert.deepEqual(bundle.evidence.hintUsage, { count: 0, maxLevel: 0 });
  assert.equal(bundle.evidence.independenceFlag, true);
  assert.equal(bundle.evaluation.evaluatorVersion, evalOut.evaluatorVersion);
});

// 13. Hint-use & p6s_alg_i1 independent verification safeguards
test('13. hint usage (including maxHintLevel=1 on p6s_alg_i1) demotes attempt from independent mastery', () => {
  // Even if hintsUsed === 0 but maxHintLevel === 1 (e.g. L1 scaffold viewed on p6s_alg_i1), MUST demote
  const demotedByLevel = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p6s_algebra_intro',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    maxHintLevel: 1,
    evidenceGroupId: 'grp_alg_hint_l1',
  });
  assert.equal(demotedByLevel.independentCorrect, 0);
  assert.equal(demotedByLevel.independentTotal, 0);
  assert.equal(demotedByLevel.guidedCorrect, 1);
  assert.notEqual(demotedByLevel.status, 'demonstrated_independently');

  // Same with hintsUsed > 0
  const demotedByCount = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p6s_algebra_intro',
    mode: 'independent',
    correct: true,
    hintsUsed: 1,
    maxHintLevel: 3,
    evidenceGroupId: 'grp_alg_hint_l3',
  });
  assert.equal(demotedByCount.independentCorrect, 0);
  assert.equal(demotedByCount.status, 'developing_with_support');

  // Neutral skip & invalid input handling
  const skipped = updateObjectiveLearningState({
    existing: demotedByCount,
    objectiveId: 'p6s_algebra_intro',
    mode: 'independent',
    correct: false,
    isSkipped: true,
    hintsUsed: 0,
    evidenceGroupId: 'grp_alg_skip',
  });
  assert.equal(skipped.skippedCount, 1);
  assert.equal(skipped.attempts, demotedByCount.attempts);
  assert.equal(skipped.status, demotedByCount.status);
});

// 14 & 15. Correlated retries & SLP regression preservation
test('14-15. correlated retries do not inflate distinctEvidenceGroups and 30-day mastery rules stay intact', () => {
  let state = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p1_number_bonds_10',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    retries: 3,
    evidenceGroupId: 'sess_a:vf_1',
  });
  state = updateObjectiveLearningState({
    existing: state,
    objectiveId: 'p1_number_bonds_10',
    mode: 'independent',
    correct: true,
    hintsUsed: 0,
    retries: 4,
    evidenceGroupId: 'sess_a:vf_1',
  });
  assert.equal(state.distinctEvidenceGroups, 1);
  assert.notEqual(state.status, 'demonstrated_independently');

  // 2nd distinct independent/transfer group + 3rd transfer completes qualitative gate
  state = updateObjectiveLearningState({
    existing: state,
    objectiveId: 'p1_number_bonds_10',
    mode: 'guided',
    correct: true,
    hintsUsed: 1,
    maxHintLevel: 1,
    evidenceGroupId: 'sess_b:vf_2',
  });
  state = updateObjectiveLearningState({
    existing: state,
    objectiveId: 'p1_number_bonds_10',
    mode: 'transfer',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'sess_c:vf_3',
  });
  assert.equal(state.status, 'demonstrated_independently');
  assert.equal(state.distinctEvidenceGroups, 3);
});

// 16. Zero confidential data exposure in StudentDeliveredQuestion & API routes
test('16. zero confidential answers, evaluator specs, L4 hints, reviewer notes, or quarantine fields exposed to students', async () => {
  const repo = new QuestionRepository();
  const list = await repo.retrievePublishedQuestions({ limit: 50 });
  assert.ok(list.items.length > 0);
  assert.ok(list.items.length <= 50);
  assert.ok(list.totalMatched >= list.items.length);

  const forbiddenKeys = [
    'canonicalAnswer',
    'acceptedEquivalents',
    'correctOptionIds',
    'evaluator',
    'isCorrect',
    'workedSolution',
    'solutionSummary',
    'simulatedTutorNote',
    'reviewerNotes',
    'quarantineStatus',
    'quarantineReason',
    'requiresHumanReview',
    'L4',
  ];

  for (const dq of list.items) {
    const serialized = JSON.stringify(dq);
    for (const key of forbiddenKeys) {
      assert.equal(
        serialized.includes(`"${key}"`),
        false,
        `Forbidden key "${key}" found in StudentDeliveredQuestion ${dq.questionId}`,
      );
    }
    const hintRes = await repo.requestSafeHintForQuestion({
      question: dq,
      hintLevel: 4, // Attempt to request L4 -> must clamp to L3 max
    });
    assert.ok(hintRes.hintLevel <= 3);
  }

  // Test HTTP /api/question-bank/evaluate security boundaries
  const { bundles, workedExamples, report } = prepareQuestionBankMigrationData({
    targetFirebaseProjectId: TEST_ENV.firebaseProjectId,
    targetFirestoreDatabaseId: TEST_ENV.firebaseDatabaseId,
  });
  const memStore = new InMemoryQuestionBankStore();
  await memStore.upsertBundlesIdempotent({ bundles, workedExamples, report });

  const studentToken = 'hdr_stu.pay_stu.sig_stu';
  const injectedAuth = createAuthMiddleware({
    env: TEST_ENV,
    verifyToken: async (idToken: string) => {
      if (idToken !== studentToken) throw new Error('Invalid');
      return {
        uid: 'stu_1',
        email: 'stu_1@test.local',
        email_verified: true,
        sub: 'stu_1',
        iss: 'https://securetoken.google.com/magnificent-era-14flp',
        aud: 'magnificent-era-14flp',
        exp: Math.floor(Date.now() / 1000) + 3600,
        iat: Math.floor(Date.now() / 1000),
        auth_time: Math.floor(Date.now() / 1000),
        firebase: { identities: {}, sign_in_provider: 'google.com' },
      } as DecodedIdToken;
    },
    resolveRole: async () => 'student' as ServerUserRole,
  });

  const app = createServerApp({
    env: TEST_ENV,
    apiOptions: { authMiddleware: injectedAuth, questionBankStore: memStore },
  });

  await withServer(app, async (baseUrl) => {
    // Authoritative answer evaluation requires a verified Bearer token.
    const unauthEval = await fetch(`${baseUrl}/api/question-bank/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId: 'p1_nb_i1', rawInput: '2', isSkipped: false }),
    });
    assert.equal(unauthEval.status, 401);

    // Student evaluating a quarantined question receives 404
    const quarantinedEval = await fetch(`${baseUrl}/api/question-bank/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ questionId: 'p4_ang_g1', rawInput: 'Obtuse', isSkipped: false }),
    });
    assert.equal(quarantinedEval.status, 404);

    // Student evaluating a valid published question receives sanitized grading without canonicalAnswer or L4
    const validEval = await fetch(`${baseUrl}/api/question-bank/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ questionId: 'p1_nb_i1', rawInput: '2', isSkipped: false }),
    });
    assert.equal(validEval.status, 200);
    const validBody = (await validEval.json()) as Record<string, unknown>;
    assert.equal(validBody.outcome, 'correct');
    assert.equal(validBody.canonicalAnswer, undefined);
    assert.equal(validBody.acceptedEquivalents, undefined);
    assert.equal(validBody.evaluator, undefined);

    const wrongEval = await fetch(`${baseUrl}/api/question-bank/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ questionId: 'p1_nb_i1', rawInput: '3', isSkipped: false }),
    });
    assert.equal(wrongEval.status, 200);
    const wrongBody = (await wrongEval.json()) as Record<string, unknown>;
    assert.equal(wrongBody.outcome, 'incorrect');
    assert.equal(wrongBody.canonicalAnswer, undefined);
    assert.equal(wrongBody.evaluator, undefined);
    assert.equal(wrongBody.workedSolution, undefined);

    const skippedEval = await fetch(`${baseUrl}/api/question-bank/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ questionId: 'p1_nb_i1', rawInput: '', isSkipped: true }),
    });
    assert.equal(skippedEval.status, 200);
    const skippedBody = (await skippedEval.json()) as Record<string, unknown>;
    assert.equal(skippedBody.outcome, 'skipped');
    assert.equal(skippedBody.canonicalAnswer, undefined);
    assert.equal(skippedBody.evaluator, undefined);
    assert.equal(skippedBody.workedSolution, undefined);
  });
});

// Extra guard verification: verify toStudentDeliveredQuestion throws on ineligible record
test('guard: toStudentDeliveredQuestion throws on quarantined or unpublished public record', () => {
  assert.equal(
    isQuestionEligibleForStudentDelivery({
      questionId: 'p4_ang_g1',
      publicationStatus: 'published',
      isActive: true,
      quarantineStatus: 'none',
    }),
    false,
  );
  assert.throws(() =>
    toStudentDeliveredQuestion(
      makeCustomPublicQuestion({
        questionId: 'p4_ang_g1',
        publicationStatus: 'published',
        isActive: true,
        quarantineStatus: 'none',
      }),
      'firestore',
    ),
  );
});
