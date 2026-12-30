import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { createServerApp } from '../server/app';
import { CURRICULUM_OBJECTIVES as SERVER_CURRICULUM_OBJECTIVES } from '../server/data/curriculum';
import { loadServerEnv } from '../server/lib/env';
import type { ServerUserRole } from '../server/lib/firebaseAdmin';
import { prepareQuestionBankMigrationData } from '../server/lib/questionBankMigration';
import {
  FirestoreQuestionBankStore,
  InMemoryQuestionBankStore,
  QuestionBankRepository,
  QUESTION_BANK_COLLECTIONS,
} from '../server/lib/questionBankRepository';
import { evaluateServerStaticQuestionAnswer } from '../server/lib/questionBankStaticFallback';
import { createAuthMiddleware } from '../server/middleware/auth';
import { CURRICULUM_OBJECTIVES as CLIENT_CURRICULUM_OBJECTIVES } from '../src/data/curriculum';
import { P6_STANDARD_GENERATED_OBJECTIVES } from '../src/data/generatedP6Objectives';
import { getGeneratedP6PublicQuestionRecords, getServerStaticFallbackCorpus } from '../server/lib/questionBankStaticFallback';
import {
  PUBLIC_OBJECTIVE_CATALOG,
  PUBLIC_STUDENT_SAFE_QUESTIONS,
} from '../src/data/curriculumCatalog';
import { computeCurriculumCompleteness } from '../src/data/moeSyllabus2025';
import { DEFAULT_ADAPTIVE_CONFIG } from '../src/data/syntheticSeeds';
import { updateObjectiveLearningState } from '../src/lib/adaptiveEngine';
import {
  QUARANTINED_QUESTION_IDS,
  getStaticFallbackPublicRecords,
  isQuestionEligibleForStudentDelivery,
} from '../src/lib/questionBankPolicy';
import {
  QuestionRepository,
  createHttpQuestionBankAdapter,
} from '../src/lib/questionRepository';
import type { ConfidentialQuestionRecord, PublicQuestionRecord } from '../src/types/questionBank';

const TEST_ENV = loadServerEnv({
  PORT: '3000',
  NODE_ENV: 'test',
  APP_URL: 'https://allowed.example.com',
  FIREBASE_PROJECT_ID: 'magnificent-era-14flp',
  FIREBASE_DATABASE_ID: 'ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48',
  FIREBASE_USE_ADC: 'false',
});

test('production server environment requires isolated Firebase settings but not a bootstrap admin email', () => {
  const valid = {
    NODE_ENV: 'production',
    APP_URL: 'https://staging.example.com',
    FIREBASE_PROJECT_ID: 'staging-project',
    FIREBASE_DATABASE_ID: 'staging-db',
    VITE_FIREBASE_PROJECT_ID: 'staging-project',
    VITE_FIRESTORE_DATABASE_ID: 'staging-db',
    FIREBASE_USE_ADC: 'true',
  };
  const env = loadServerEnv(valid);
  assert.equal(env.isProduction, true);
  assert.equal(env.firebaseProjectId, 'staging-project');
  assert.equal(env.firebaseDatabaseId, 'staging-db');
  assert.equal(env.clientFirebaseProjectId, 'staging-project');
  assert.equal(env.clientFirebaseDatabaseId, 'staging-db');
  assert.equal(env.bootstrapAdminEmail, '');

  assert.throws(
    () => loadServerEnv({ ...valid, APP_URL: 'not-a-url' }),
    /APP_URL must be a valid http\(s\) origin/,
  );
  assert.throws(
    () => loadServerEnv({ ...valid, FIREBASE_PROJECT_ID: undefined }),
    /FIREBASE_PROJECT_ID must be explicitly configured/,
  );
  assert.throws(
    () => loadServerEnv({ ...valid, FIREBASE_DATABASE_ID: undefined }),
    /FIREBASE_DATABASE_ID must be explicitly configured/,
  );
  assert.equal(loadServerEnv({ ...valid, BOOTSTRAP_ADMIN_EMAIL: undefined }).bootstrapAdminEmail, '');
  assert.throws(
    () => loadServerEnv({ ...valid, VITE_FIREBASE_PROJECT_ID: 'different-client-project' }),
    /Server and client Firebase project IDs must match/,
  );
  assert.throws(
    () => loadServerEnv({ ...valid, VITE_FIRESTORE_DATABASE_ID: 'different-client-db' }),
    /Server and client Firestore database IDs must match/,
  );
  assert.throws(
    () => loadServerEnv({ ...valid, FIREBASE_PROJECT_ID: 'magnificent-era-14flp', VITE_FIREBASE_PROJECT_ID: 'magnificent-era-14flp' }),
    /must not use the repository development Firebase project/,
  );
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

function collectAllFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectAllFiles(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

function makeStudentAuthMiddleware(token = 'hdr_stu.pay_stu.sig_stu') {
  return createAuthMiddleware({
    env: TEST_ENV,
    verifyToken: async (idToken: string) => {
      if (idToken !== token) throw new Error('Invalid token');
      return {
        uid: 'stu_p21',
        email: 'stu_p21@test.local',
        email_verified: true,
        sub: 'stu_p21',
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
}

// Firestore delivery rules must match the shared application publication policy.
test('Firestore public question reads fail closed when quarantine metadata is missing', () => {
  const rulesPath = path.resolve('firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /'quarantineStatus' in existing\(\) && existing\(\)\.quarantineStatus == 'none'/);
  assert.match(rules, /'quarantineStatus' in resource\.data && resource\.data\.quarantineStatus == 'none'/);
  assert.doesNotMatch(rules, /!\('quarantineStatus' in (?:existing\(\)|resource\.data)\)/);
  assert.match(rules, /data\.stage in \['learn', 'worked', 'guided', 'independent', 'transfer', 'retention', 'summary', 'diag_broad', 'diag_targeted', 'diag_done'\]/);
});

// 1. Static client separation and completeness preservation
test('1. client and server catalogs share 94 source objectives plus 8 generated P6 Standard objectives', () => {
  assert.equal(PUBLIC_OBJECTIVE_CATALOG.length, 94);
  assert.equal(P6_STANDARD_GENERATED_OBJECTIVES.length, 8);
  assert.equal(CLIENT_CURRICULUM_OBJECTIVES.length, PUBLIC_OBJECTIVE_CATALOG.length + P6_STANDARD_GENERATED_OBJECTIVES.length);
  assert.equal(SERVER_CURRICULUM_OBJECTIVES.length, CLIENT_CURRICULUM_OBJECTIVES.length);
  for (const generatedObjective of P6_STANDARD_GENERATED_OBJECTIVES) {
    assert.ok(SERVER_CURRICULUM_OBJECTIVES.some((objective) => objective.id === generatedObjective.id), `${generatedObjective.id} must be available to server-side SLP logic`);
  }
  const generatedP6PublicQuestions = getGeneratedP6PublicQuestionRecords();
  assert.equal(generatedP6PublicQuestions.length, 0, 'Unapproved P6 technical-preview records must be excluded from the public runtime artifact.');
  const expectedGeneratedP6Count = generatedP6PublicQuestions.length;
  assert.equal(PUBLIC_STUDENT_SAFE_QUESTIONS.length, 43);

  for (const obj of CLIENT_CURRICULUM_OBJECTIVES) {
    assert.equal(obj.guidedItems.length, 0, `${obj.id} must have no guidedItems in client bundle`);
    assert.equal(obj.independentItems.length, 0, `${obj.id} must have no independentItems in client bundle`);
    assert.equal(obj.transferItem, undefined, `${obj.id} must have no transferItem in client bundle`);
    assert.equal(obj.retentionItem, undefined, `${obj.id} must have no retentionItem in client bundle`);
    assert.ok(obj.completenessFlags, `${obj.id} must carry precomputed completenessFlags`);
  }

  // Client completeness dashboard yields identical counts to full server corpus
  const serverStats = computeCurriculumCompleteness(SERVER_CURRICULUM_OBJECTIVES, []);
  const clientStats = computeCurriculumCompleteness(CLIENT_CURRICULUM_OBJECTIVES, []);
  assert.deepEqual(clientStats, serverStats);

  // Client fallback public records remain strictly student-safe
  const fallback = getStaticFallbackPublicRecords();
  assert.equal(fallback.length, 43);
  const serverFallback = getServerStaticFallbackCorpus();
  const generatedQuestionIds = new Set(generatedP6PublicQuestions.map((question) => question.questionId));
  const serverGeneratedP6 = serverFallback.publicRecords.filter((question) => generatedQuestionIds.has(question.questionId));
  assert.equal(serverGeneratedP6.length, expectedGeneratedP6Count, 'No unapproved generated P6 questions may enter the student-safe server corpus');
  assert.equal(serverFallback.publicRecords.filter((question) => question.cohort === 'P6_Standard').length, 36, 'Only the 36 previously reviewed historical P6 Standard static seeds remain student-deliverable');
  for (const rec of fallback) {
    assert.equal(isQuestionEligibleForStudentDelivery(rec), true);
    const json = JSON.stringify(rec);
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
      assert.equal(json.includes(forbidden), false, `Client public record leaked ${forbidden}`);
    }
  }
});

// 2. Client source tree has zero imports of server/ and zero confidential static files
test('2. client src/ contains zero confidential static files and zero server imports', () => {
  const srcFiles = collectAllFiles(path.resolve('src'));
  assert.equal(fs.existsSync(path.resolve('src/data/generatedP6QuestionBank.ts')), false, 'Large generated P6 question bank must not be emitted under src/');
  for (const sourceFile of srcFiles) {
    const source = fs.readFileSync(sourceFile, 'utf8');
    assert.equal(source.includes('generatedP6QuestionBank'), false, `Client source imports a generated P6 question bank: ${path.relative(process.cwd(), sourceFile)}`);
  }
  const relFiles = srcFiles.map((f) => path.relative(process.cwd(), f).replace(/\\/g, '/'));

  for (const forbiddenSrcPath of [
    'src/data/curriculumMeta.ts',
    'src/data/syllabusLessons2025.ts',
    'src/data/syllabusBatches',
  ]) {
    assert.equal(
      relFiles.some((f) => f.includes(forbiddenSrcPath)),
      false,
      `Confidential static file still under client src/: ${forbiddenSrcPath}`,
    );
  }

  for (const file of srcFiles) {
    if (!/\.(ts|tsx)$/.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    assert.equal(
      /from\s+['"][^'"]*server\//.test(text),
      false,
      `Client source ${file} imports server-only module`,
    );
    assert.equal(
      text.includes('evaluateStaticQuestionAnswer'),
      false,
      `Client source ${file} references removed local evaluator`,
    );
  }
});

// 3. Built client assets (dist/) contain zero confidential keys, option flags, evaluator specs, or sourcemaps
test('3. built client bundle (dist/) excludes all question-bank answers, isCorrect flags, evaluator specs, and L4 keys', () => {
  const distDir = path.resolve('dist');
  assert.equal(fs.existsSync(distDir), true, 'dist/ directory must exist (run vite build first)');
  const distFiles = collectAllFiles(distDir);
  const jsFiles = distFiles.filter((f) => f.endsWith('.js'));
  const mapFiles = distFiles.filter((f) => f.endsWith('.map'));

  assert.ok(jsFiles.length > 0, 'dist/ must contain built JS bundles');
  const totalJsBytes = jsFiles.reduce((sum, file) => sum + fs.statSync(file).size, 0);
  assert.ok(totalJsBytes < 8 * 1024 * 1024, `Client JS bundles must stay below 8 MiB; found ${(totalJsBytes / 1024 / 1024).toFixed(2)} MiB`);
  const serverBundlePath = path.resolve('server.js');
  assert.equal(fs.existsSync(serverBundlePath), true, 'server.js must exist after the production build');
  const serverBundleBytes = fs.statSync(serverBundlePath).size;
  assert.ok(serverBundleBytes < 8 * 1024 * 1024, `server.js must load large question JSON at runtime instead of embedding it; found ${(serverBundleBytes / 1024 / 1024).toFixed(2)} MiB`);

  assert.equal(mapFiles.length, 0, 'Production dist/ must not expose .map source maps');

  const combinedBundle = jsFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  for (const question of getGeneratedP6PublicQuestionRecords()) {
    assert.equal(combinedBundle.includes(question.questionId), false, `Server-only P6 question ${question.questionId} leaked into dist/`);
  }

  // Verify no confidential option correctness flags or question-bank answer structures leaked into dist/
  assert.equal(combinedBundle.includes('"isCorrect"'), false);
  assert.equal(combinedBundle.includes('isCorrect:!0'), false);
  assert.equal(combinedBundle.includes('isCorrect:true'), false);
  assert.equal(combinedBundle.includes('acceptedEquivalents:'), false);
  assert.equal(combinedBundle.includes('"acceptedEquivalents"'), false);
  assert.equal(combinedBundle.includes('simulatedTutorNote'), false);
  assert.equal(/solutionSummary\s*:\s*['"`][^'"`]+['"`]/.test(combinedBundle), false);
  assert.equal(/canonicalAnswer\s*:\s*['"`][^'"`]+['"`]/.test(combinedBundle), false);
  assert.equal(combinedBundle.includes('stemAllowedNumbers'), false);
  assert.equal(combinedBundle.includes('evaluateStaticQuestionAnswer'), false);
  assert.equal(combinedBundle.includes('evaluateServerStaticQuestionAnswer'), false);
  assert.equal(combinedBundle.includes('questionBankConfidential'), false);
  assert.equal(combinedBundle.includes('"L4"'), false);

  // Programmatically scan ALL 444 question bank confidential strings (L4 hints, solutionSummary,
  // simulatedTutorNote, evaluatorId, and confidential prompts) to prove ZERO confidential keys remain in dist/
  const catalogJson = JSON.stringify(PUBLIC_OBJECTIVE_CATALOG);
  const allPublicLessonText = JSON.stringify(
    PUBLIC_OBJECTIVE_CATALOG.map((publicObj) => ({
      summary: publicObj.summary,
      conceptSteps: publicObj.conceptSteps,
      workedExample: publicObj.workedExample,
      observableCompetency: publicObj.observableCompetency,
      commonMisconceptions: publicObj.commonMisconceptions,
    })),
  );
  const publishedSafeIds = new Set(PUBLIC_STUDENT_SAFE_QUESTIONS.map((q) => q.questionId));
  for (const obj of SERVER_CURRICULUM_OBJECTIVES) {
    const items = [
      ...obj.guidedItems,
      ...obj.independentItems,
      ...(obj.transferItem ? [obj.transferItem] : []),
      ...(obj.retentionItem ? [obj.retentionItem] : []),
    ];
    for (const item of items) {
      assert.equal(
        catalogJson.includes(item.evaluator.evaluatorId),
        false,
        `Confidential evaluatorId ${item.evaluator.evaluatorId} leaked into PUBLIC_OBJECTIVE_CATALOG`,
      );
      if (item.evaluator.evaluatorId !== 'eval_p5s_bm_g1') {
        assert.equal(
          combinedBundle.includes(item.evaluator.evaluatorId),
          false,
          `Confidential evaluatorId ${item.evaluator.evaluatorId} from ${item.id} leaked into dist/`,
        );
      }
      if (!publishedSafeIds.has(item.id) && item.prompt.length >= 25 && !allPublicLessonText.includes(item.prompt)) {
        assert.equal(
          combinedBundle.includes(item.prompt),
          false,
          `Unpublished/quarantined prompt from ${item.id} leaked into dist/`,
        );
      }
      if (item.hintLadder.L4 && item.hintLadder.L4.length >= 20 && !allPublicLessonText.includes(item.hintLadder.L4)) {
        assert.equal(
          combinedBundle.includes(item.hintLadder.L4),
          false,
          `Confidential L4 hint from ${item.id} leaked into dist/`,
        );
      }
      if (item.solutionSummary && item.solutionSummary.length >= 20 && !allPublicLessonText.includes(item.solutionSummary)) {
        assert.equal(
          combinedBundle.includes(item.solutionSummary),
          false,
          `Confidential solutionSummary from ${item.id} leaked into dist/`,
        );
      }
      for (const opt of item.options) {
        if (
          opt.simulatedTutorNote &&
          opt.simulatedTutorNote.length >= 20 &&
          !allPublicLessonText.includes(opt.simulatedTutorNote)
        ) {
          assert.equal(
            combinedBundle.includes(opt.simulatedTutorNote),
            false,
            `Confidential simulatedTutorNote from ${item.id} leaked into dist/`,
          );
        }
      }
    }
  }
});

// 4. Server static fallback evaluator preserves deterministic marking accuracy when Firestore unavailable/empty
test('4. server static fallback evaluates deterministically when Firestore is unavailable or empty', async () => {
  // Direct unit check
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

  // Fraction equivalency / choice match on published fraction question
  const fracCorrect = evaluateServerStaticQuestionAnswer({
    questionId: 'p3_eq_i1',
    rawInput: '2/5',
    isSkipped: false,
  });
  assert.ok(fracCorrect);
  assert.equal(fracCorrect.outcome, 'correct');

  // Quarantined & unpublished blocked when allowUnpublished=false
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

  // HTTP /api/question-bank/evaluate without Firestore store (uses server static fallback cleanly)
  const app = createServerApp({
    env: TEST_ENV,
    apiOptions: {
      // No questionBankStore -> simulates Firestore unavailable / unpopulated.
      // Inject a verified synthetic student identity so the test exercises the
      // authenticated evaluation contract without contacting Firebase.
      authMiddleware: makeStudentAuthMiddleware(),
    },
  });

  await withServer(app, async (baseUrl) => {
    const adapter = createHttpQuestionBankAdapter({
      baseUrl: `${baseUrl}/api/question-bank`,
      getAuthToken: () => 'hdr_stu.pay_stu.sig_stu',
    });
    const repo = new QuestionRepository({ adapter });
    const qRes = await repo.retrievePublishedQuestions({ objectiveId: 'p1_number_bonds_10' });
    const target = qRes.items.find((q) => q.questionId === 'p1_nb_i1');
    assert.ok(target);

    const evalRes = await repo.evaluateSubmittedAnswer({
      question: target,
      rawInput: '2',
      isSkipped: false,
    });
    assert.equal(evalRes.outcome, 'correct');
    assert.equal(evalRes.verified, true);
    assert.equal(evalRes.source, 'static_fallback');

    // Quarantined item fails 404 -> unavailable
    const quarantinedEval = await adapter.evaluateAnswer!({
      questionId: 'p4_ang_g1',
      rawInput: 'Obtuse',
      isSkipped: false,
    });
    assert.equal(quarantinedEval?.outcome, 'unavailable');
    assert.equal(quarantinedEval?.verified, false);
    assert.equal(quarantinedEval?.unavailableReason, 'question_not_found');
  });
});

// 5. Sentinel answer tests through Firestore-backed store & HTTP endpoints
test('5. Firestore-backed questionBankConfidential evaluates accurately and hides confidential keys on all routes', async () => {
  const { bundles, workedExamples, report } = prepareQuestionBankMigrationData({
    targetFirebaseProjectId: TEST_ENV.firebaseProjectId,
    targetFirestoreDatabaseId: TEST_ENV.firebaseDatabaseId,
  });
  const memStore = new InMemoryQuestionBankStore();
  await memStore.upsertBundlesIdempotent({ bundles, workedExamples, report });

  // Inject an unmistakable sentinel value inside questionBankConfidential (not present in static files)
  const confMap = (memStore as unknown as { confidentialMap: Map<string, ConfidentialQuestionRecord> }).confidentialMap;
  const origConf = confMap.get('p1_nb_i1')!;
  const sentinelEq = 'SENTINEL_CONFIDENTIAL_EQ_9941';
  confMap.set('p1_nb_i1', {
    ...origConf,
    evaluator: {
      ...origConf.evaluator,
      evaluatorType: 'exact_choice',
      acceptedEquivalents: [sentinelEq],
    },
  });

  // Wire mocked Firestore around memStore so FirestoreQuestionBankStore path executes end-to-end
  const pubMap = (memStore as unknown as { publicMap: Map<string, PublicQuestionRecord> }).publicMap;
  const mockDb = {
    collection(collectionName: string) {
      const makeQ = (filters: Array<{ field: string; value: unknown }>, limitCount?: number, cursor?: string) => ({
        where(field: string, _op: string, value: unknown) {
          return makeQ([...filters, { field, value }], limitCount, cursor);
        },
        orderBy() {
          return makeQ(filters, limitCount, cursor);
        },
        limit(n: number) {
          return makeQ(filters, n, cursor);
        },
        startAfter(c: string) {
          return makeQ(filters, limitCount, c);
        },
        doc(docId: string) {
          return {
            async get() {
              if (collectionName === QUESTION_BANK_COLLECTIONS.public) {
                const rec = pubMap.get(docId);
                return { exists: Boolean(rec), id: docId, data: () => (rec ? structuredClone(rec) : undefined) };
              }
              if (collectionName === QUESTION_BANK_COLLECTIONS.confidential) {
                const rec = confMap.get(docId);
                return { exists: Boolean(rec), id: docId, data: () => (rec ? structuredClone(rec) : undefined) };
              }
              return { exists: false, id: docId, data: () => undefined };
            },
          };
        },
        async get() {
          if (collectionName !== QUESTION_BANK_COLLECTIONS.public) return { empty: true, docs: [] };
          const all = Array.from(pubMap.values())
            .filter((d) => filters.every((f) => (d as unknown as Record<string, unknown>)[f.field] === f.value))
            .sort((a, b) => a.questionId.localeCompare(b.questionId));
          const sliced = (cursor ? all.filter((d) => d.questionId > cursor) : all).slice(0, limitCount ?? 50);
          return {
            empty: sliced.length === 0,
            docs: sliced.map((d) => ({
              id: d.questionId,
              data: () => structuredClone(d),
              get: (k: string) => (d as unknown as Record<string, unknown>)[k],
            })),
          };
        },
      });
      return makeQ([]);
    },
  };

  const fsStore = new FirestoreQuestionBankStore(mockDb as never);
  const studentToken = 'hdr_stu.pay_stu.sig_stu';
  const app = createServerApp({
    env: TEST_ENV,
    apiOptions: {
      authMiddleware: makeStudentAuthMiddleware(studentToken),
      questionBankStore: fsStore,
    },
  });

  await withServer(app, async (baseUrl) => {
    // Anonymous students can read only sanitised published records.
    const anonymousList = await fetch(`${baseUrl}/api/question-bank/public?objectiveId=p1_number_bonds_10`);
    assert.equal(anonymousList.status, 200);
    const anonymousListText = await anonymousList.text();
    assert.equal(anonymousListText.includes(sentinelEq), false);
    assert.equal(anonymousListText.includes('canonicalAnswer'), false);
    assert.equal(anonymousListText.includes('isCorrect'), false);

    const unpublishedRequest = await fetch(`${baseUrl}/api/question-bank/public?includeUnpublished=true`);
    assert.equal(unpublishedRequest.status, 403);

    // Public endpoints must NEVER contain sentinel
    const pubListText = await (
      await fetch(`${baseUrl}/api/question-bank/public?objectiveId=p1_number_bonds_10`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      })
    ).text();
    assert.equal(pubListText.includes(sentinelEq), false);
    assert.equal(pubListText.includes('canonicalAnswer'), false);
    assert.equal(pubListText.includes('isCorrect'), false);

    const pubOneText = await (
      await fetch(`${baseUrl}/api/question-bank/public/p1_nb_i1`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      })
    ).text();
    assert.equal(pubOneText.includes(sentinelEq), false);

    // Server evaluates against questionBankConfidential (recognizing sentinelEq only known in Firestore!)
    const evalRes = await fetch(`${baseUrl}/api/question-bank/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ questionId: 'p1_nb_i1', rawInput: sentinelEq, isSkipped: false }),
    });
    assert.equal(evalRes.status, 200);
    const evalText = await evalRes.text();
    const evalJson = JSON.parse(evalText) as Record<string, unknown>;
    assert.equal(evalJson.outcome, 'correct');
    assert.equal(evalJson.source, 'firestore');
    assert.equal(evalText.includes('canonicalAnswer'), false);
    assert.equal(evalText.includes('acceptedEquivalents'), false);
    assert.equal(evalText.includes('optionsConfidential'), false);
    assert.equal(evalText.includes('"evaluator"'), false);

    // Verify invalid input returns 400 -> adapter maps cleanly without progress mutation
    const tooLong = await fetch(`${baseUrl}/api/question-bank/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ questionId: 'p1_nb_i1', rawInput: 'x'.repeat(200), isSkipped: false }),
    });
    assert.equal(tooLong.status, 400);
  });

  // Production/staging answer evaluation requires a verified Firebase identity.
  const productionApp = createServerApp({
    env: { ...TEST_ENV, isProduction: true },
    apiOptions: {
      authMiddleware: makeStudentAuthMiddleware(studentToken),
      questionBankStore: fsStore,
    },
  });
  await withServer(productionApp, async (baseUrl) => {
    const anonymousEvaluation = await fetch(`${baseUrl}/api/question-bank/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId: 'p1_nb_i1', rawInput: sentinelEq, isSkipped: false }),
    });
    assert.equal(anonymousEvaluation.status, 401);

    const authenticatedEvaluation = await fetch(`${baseUrl}/api/question-bank/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ questionId: 'p1_nb_i1', rawInput: sentinelEq, isSkipped: false }),
    });
    assert.equal(authenticatedEvaluation.status, 200);
  });
});

// 6. Unavailable server evaluator never fabricates verdicts or pollutes SLP evidence
test('6. offline / unauthenticated / failed evaluation returns unavailable and leaves SLP completely untouched', async () => {
  const sampleQ = new QuestionRepository().listEligibleSync({ objectiveId: 'p1_number_bonds_10' })[0];
  assert.ok(sampleQ);

  // Case A: no adapter
  const noAdapterRepo = new QuestionRepository();
  const resA = await noAdapterRepo.evaluateSubmittedAnswer({
    question: sampleQ,
    rawInput: '2',
    isSkipped: false,
  });
  assert.equal(resA.outcome, 'unavailable');
  assert.equal(resA.verified, false);
  assert.equal(resA.correctOptionId, null);

  // Case B: HTTP adapter must fail closed without a verified sign-in token
  const noTokenAdapter = createHttpQuestionBankAdapter({
    baseUrl: 'http://127.0.0.1:1/api/question-bank',
    getAuthToken: () => null,
  });
  const noTokenRepo = new QuestionRepository({ adapter: noTokenAdapter });
  const resB = await noTokenRepo.evaluateSubmittedAnswer({
    question: sampleQ,
    rawInput: '2',
    isSkipped: false,
  });
  assert.equal(resB.outcome, 'unavailable');
  assert.equal(resB.verified, false);
  assert.equal(resB.unavailableReason, 'auth_required');

  // Case C: HTTP adapter receiving 503 Service Unavailable
  const err503Adapter = createHttpQuestionBankAdapter({
    baseUrl: 'https://offline.local/api/question-bank',
    getAuthToken: () => 'tok',
    fetchImpl: async () =>
      new Response(JSON.stringify({ ok: false }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }),
  });
  const errRepo = new QuestionRepository({ adapter: err503Adapter });
  const resC = await errRepo.evaluateSubmittedAnswer({
    question: sampleQ,
    rawInput: '2',
    isSkipped: false,
  });
  assert.equal(resC.outcome, 'unavailable');
  assert.equal(resC.verified, false);
  assert.equal(resC.unavailableReason, 'endpoint_unavailable');
  assert.equal(resC.correctOptionId, null);

  // Case D: SLP state update with isUnavailable: true preserves prior progress identically
  const prior = updateObjectiveLearningState({
    existing: undefined,
    objectiveId: 'p1_number_bonds_10',
    mode: 'guided',
    correct: true,
    hintsUsed: 0,
    evidenceGroupId: 'grp_init',
    spacedReviewDays: DEFAULT_ADAPTIVE_CONFIG.spacedReviewDays,
    ruleVersion: DEFAULT_ADAPTIVE_CONFIG.slpAlgorithmVersion,
    nowIso: '2026-01-01T00:00:00.000Z',
  });
  const afterUnavailable = updateObjectiveLearningState({
    existing: prior,
    objectiveId: 'p1_number_bonds_10',
    mode: 'independent',
    correct: true,
    isUnavailable: true,
    hintsUsed: 0,
    evidenceGroupId: 'grp_unverified',
    nowIso: '2026-01-02T00:00:00.000Z',
  });
  assert.deepEqual(afterUnavailable, prior);

  // Case E: Neutral skip still works safely offline without revealing answers
  const skipOffline = await noAdapterRepo.evaluateSubmittedAnswer({
    question: sampleQ,
    rawInput: '',
    isSkipped: true,
  });
  assert.equal(skipOffline.outcome, 'skipped');
  assert.equal(skipOffline.verified, true);
  assert.equal(skipOffline.correctOptionId, null);
  assert.equal(QUARANTINED_QUESTION_IDS.has('p4_ang_g1'), true);
});
