import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Linter } from 'eslint';
import securityRulesPlugin from '@firebase/eslint-plugin-security-rules';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { CURRICULUM_OBJECTIVES } from '../server/data/curriculum';
import { createServerApp } from '../server/app';
import { loadServerEnv } from '../server/lib/env';
import {
  FirebaseAdminNotConfiguredError,
  type ServerUserRole,
} from '../server/lib/firebaseAdmin';
import {
  prepareQuestionBankMigrationData,
  runQuestionBankMigration,
} from '../server/lib/questionBankMigration';
import {
  InMemoryQuestionBankStore,
  QuestionBankRepository,
} from '../server/lib/questionBankRepository';
import { createAuthMiddleware } from '../server/middleware/auth';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

async function test(name: string, fn: () => Promise<void> | void): Promise<void> {
  try {
    await fn();
    results.push({ name, passed: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    results.push({ name, passed: false, error: message });
    console.error(`FAIL: ${name} -> ${message}`);
  }
}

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

function fakeToken(label: string): string {
  return `hdr_${label}.pay_${label}.sig_${label}`;
}

async function run(): Promise<void> {
  const testEnv = loadServerEnv({
    PORT: '3000',
    NODE_ENV: 'test',
    APP_URL: 'https://allowed.example.com',
    FIREBASE_PROJECT_ID: 'magnificent-era-14flp',
    FIREBASE_DATABASE_ID: 'ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48',
  });

  // 1. Source corpus verification & reconciliation
  await test('Dry-run migration reconciles all current objectives, 92 official topics, 444 legacy questions, and one worked example per objective', async () => {
    const { report, bundles, workedExamples } = prepareQuestionBankMigrationData({
      targetFirebaseProjectId: testEnv.firebaseProjectId,
      targetFirestoreDatabaseId: testEnv.firebaseDatabaseId,
      timestampIso: '2026-06-01T00:00:00.000Z',
      runId: 'test_dry_run_1',
    });

    assert.equal(report.dryRun, true);
    assert.equal(report.storageTarget, 'dry_run_only');
    assert.equal(report.targetFirebaseProjectId, 'magnificent-era-14flp');
    assert.equal(report.targetFirestoreDatabaseId, 'ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48');

    assert.equal(report.counts.totalObjectivesScanned, CURRICULUM_OBJECTIVES.length);
    assert.equal(report.counts.totalOfficialTopicsCovered, 92);
    assert.equal(report.counts.totalQuestionsExtracted, 444);
    assert.equal(report.counts.totalGuidedQuestions, 162);
    assert.equal(report.counts.totalIndependentQuestions, 94);
    assert.equal(report.counts.totalTransferQuestions, 94);
    assert.equal(report.counts.totalRetentionQuestions, 94);
    assert.equal(report.counts.workedExamplesCountSeparate, CURRICULUM_OBJECTIVES.length);
    assert.equal(bundles.length, 444);
    assert.equal(workedExamples.length, CURRICULUM_OBJECTIVES.length);

    assert.equal(report.counts.invalidQuestionsCount, 0);
    assert.equal(report.counts.validQuestionsCount, 444);
    assert.equal(report.reconciliation.sourceCountMatchesMigratedCount, true);
    assert.equal(report.reconciliation.allSourceObjectivesAccountedFor, true);
    assert.equal(report.reconciliation.allContentHashesVerified, true);
    assert.equal(report.reconciliation.mismatches.length, 0);

    // Every single source question must preserve its 9-axis WS02 difficulty vector
    for (const bundle of bundles) {
      const d = bundle.publicRecord.difficulty;
      const axes = [
        d.numberComplexity,
        d.steps,
        d.abstraction,
        d.representation,
        d.contextFamiliarity,
        d.reasoningDemand,
        d.languageLoad,
        d.scaffolding,
        d.transferDemand,
      ];
      assert.ok(axes.every((v) => v >= 1 && v <= 4));
      assert.equal(bundle.publicRecord.difficultyVersion, 'ws02-9axis-v1');
      assert.ok(Number.isInteger(bundle.publicRecord.difficultyLevel));
      assert.ok((bundle.publicRecord.difficultyLevel ?? 0) >= 1 && (bundle.publicRecord.difficultyLevel ?? 0) <= 10);
    }
  });

  // 2. Duplicate source item ID disambiguation & legacy objective flagging
  await test('Deterministic duplicate source ID disambiguation (6 collision groups) and legacy objective flagging (p5s_ratio_basics)', () => {
    const { report, bundles } = prepareQuestionBankMigrationData({
      targetFirebaseProjectId: testEnv.firebaseProjectId,
      targetFirestoreDatabaseId: testEnv.firebaseDatabaseId,
      timestampIso: '2026-06-01T00:00:00.000Z',
    });

    assert.equal(report.counts.duplicateSourceItemIdGroupsCount, 6);
    assert.deepEqual(
      report.duplicateSourceItemIds.map((g) => g.legacyItemId).sort(),
      ['p5f_ef_g1', 'p5f_ef_i1', 'p5s_tri_g1', 'p5s_tri_i1', 'p5s_tri_r1', 'p5s_tri_t1'],
    );

    // Ensure all 444 bundles received globally unique canonical questionIds
    const uniqueIds = new Set(bundles.map((b) => b.publicRecord.questionId));
    assert.equal(uniqueIds.size, 444);

    // Ensure both colliding P5F and P5S questions are preserved without overwriting
    assert.ok(uniqueIds.has('p5f_equiv_frac__p5f_ef_g1'));
    assert.ok(uniqueIds.has('p5f_equiv_frac_ops__p5f_ef_g1'));
    assert.ok(uniqueIds.has('p5s_area_triangle__p5s_tri_g1'));
    assert.ok(uniqueIds.has('p5s_triangle_angles__p5s_tri_g1'));

    // Ensure p5s_ratio_basics legacy placement anomaly is transparently flagged
    assert.equal(report.counts.legacyFlaggedObjectivesCount, 1);
    const ratioFlag = report.flaggedLegacyRecords.find((f) => f.objectiveId === 'p5s_ratio_basics');
    assert.ok(ratioFlag);
    assert.equal(ratioFlag.contentOrigin, 'legacy_demo_needs_remapping');
    assert.equal(ratioFlag.recommendedTargetCohort, 'P6_Standard');
    assert.equal(ratioFlag.recommendedTargetTopicId, 'moe25_p6s_ratio_1');
    assert.equal(ratioFlag.affectedQuestionIds.length, 4);
  });

  // 3. Strict public vs confidential separation
  await test('PublicQuestionRecord strictly strips canonical answers, options.isCorrect, evaluator specs, L4 spoilers, and reviewer notes', () => {
    const { bundles } = prepareQuestionBankMigrationData({
      targetFirebaseProjectId: testEnv.firebaseProjectId,
      targetFirestoreDatabaseId: testEnv.firebaseDatabaseId,
      timestampIso: '2026-06-01T00:00:00.000Z',
    });

    const forbiddenKeys = [
      'canonicalAnswer',
      'acceptedEquivalents',
      'isCorrect',
      'evaluator',
      'workedSolution',
      'reviewerNotes',
      'misconceptionHintsByCode',
      'duplicateMetadata',
      'L4',
    ];

    for (const bundle of bundles) {
      const pubJson = JSON.stringify(bundle.publicRecord);
      for (const key of forbiddenKeys) {
        assert.ok(!pubJson.includes(`"${key}"`), `Public record unexpectedly contains "${key}"`);
      }
      assert.ok(bundle.confidentialRecord.canonicalAnswer.length > 0);
      assert.ok(bundle.confidentialRecord.hintLadder.L4.length > 0);
      assert.ok(bundle.confidentialRecord.workedSolution.length > 0);
    }
  });

  // 4. Idempotent migration execution (Run 1 creates 444; Run 2 creates 0 & updates 0)
  await test('Idempotent migration creates the 444 legacy question docs and skips them unchanged on Run 2', async () => {
    const store = new InMemoryQuestionBankStore();

    const run1 = await runQuestionBankMigration({
      dryRun: false,
      env: testEnv,
      store,
      timestampIso: '2026-06-01T10:00:00.000Z',
      runId: 'mig_run_1',
    });
    assert.equal(run1.report.dryRun, false);
    assert.equal(run1.report.storageTarget, 'injected_store');
    assert.equal(run1.report.counts.createdCount, 444);
    assert.equal(run1.report.counts.updatedCount, 0);
    assert.equal(run1.report.counts.unchangedSkippedCount, 0);
    assert.deepEqual(store.snapshotCounts(), {
      publicCount: 444,
      confidentialCount: 444,
      versionCount: 444,
      validationCount: 444,
      workedExamplesCount: CURRICULUM_OBJECTIVES.length,
      migrationsCount: 1,
    });

    const run2 = await runQuestionBankMigration({
      dryRun: false,
      env: testEnv,
      store,
      timestampIso: '2026-06-01T10:05:00.000Z',
      runId: 'mig_run_2',
    });
    assert.equal(run2.report.counts.createdCount, 0);
    assert.equal(run2.report.counts.updatedCount, 0);
    assert.equal(run2.report.counts.unchangedSkippedCount, 444);
    assert.deepEqual(store.snapshotCounts(), {
      publicCount: 444,
      confidentialCount: 444,
      versionCount: 444,
      validationCount: 444,
      workedExamplesCount: CURRICULUM_OBJECTIVES.length,
      migrationsCount: 2,
    });
  });

  // 5. Paginated filtered queries, student published-only guard, and static fallback
  await test('Repository supports paginated cursor queries, published-only enforcement, and graceful static fallback', async () => {
    const store = new InMemoryQuestionBankStore();
    await runQuestionBankMigration({
      dryRun: false,
      env: testEnv,
      store,
      timestampIso: '2026-06-01T10:00:00.000Z',
      runId: 'mig_pagination',
    });

    const repo = new QuestionBankRepository({ env: testEnv, store });

    // Reviewer querying all P5_Foundation items across cursor pages (82 total)
    const collectedIds: string[] = [];
    let cursor: string | null = null;
    for (let guard = 0; guard < 10; guard += 1) {
      const page = await repo.queryPublicQuestions(
        { cohort: 'P5_Foundation', includeUnpublished: true, limit: 25, cursor },
        true,
      );
      collectedIds.push(...page.items.map((q) => q.questionId));
      if (!page.hasMore) break;
      cursor = page.nextCursor;
    }
    assert.equal(collectedIds.length, 82);
    assert.equal(new Set(collectedIds).size, 82);

    // Non-reviewer requesting includeUnpublished: true is still forced to non-quarantined published items
    const expectedRawApprovedCount = CURRICULUM_OBJECTIVES.filter(
      (o) => o.initialReviewStatus === 'approved_published',
    ).reduce(
      (acc, o) =>
        acc +
        o.guidedItems.length +
        o.independentItems.length +
        (o.transferItem ? 1 : 0) +
        (o.retentionItem ? 1 : 0),
      0,
    );
    // p4_ang_g1 is approved_published in static seed but quarantined in Phase 1.1 pending human review (44 - 1 = 43)
    const expectedSafePublishedCount = expectedRawApprovedCount - 1;
    const studentPage = await repo.queryPublicQuestions(
      { includeUnpublished: true, limit: 50 },
      false,
    );
    assert.equal(studentPage.totalMatched, expectedSafePublishedCount);
    assert.ok(
      studentPage.items.every(
        (q) =>
          q.publicationStatus === 'published' &&
          q.isActive &&
          q.quarantineStatus === 'none',
      ),
    );
    assert.equal(await repo.getPublicQuestionById('p4_ang_g1', false).then((r) => r.item), null);

    // Graceful fallback to static curriculum bank when Admin Firestore is unavailable
    const fallbackRepo = new QuestionBankRepository({ env: testEnv });
    const fallbackRes = await fallbackRepo.queryPublicQuestions({ limit: 10 }, false);
    assert.equal(fallbackRes.source, 'static_fallback');
    assert.equal(fallbackRes.fallbackReason, 'firebase_admin_not_configured');
    assert.equal(fallbackRes.items.length, 10);
    assert.ok(fallbackRes.items.every((q) => q.publicationStatus === 'published'));

    // Fail-closed live execute without Firebase Admin credentials or injected store
    await assert.rejects(
      () => runQuestionBankMigration({ dryRun: false, env: testEnv }),
      FirebaseAdminNotConfiguredError,
    );
  });

  // 6. HTTP API routes & RBAC isolation
  await test('HTTP /api/question-bank/* routes enforce RBAC, reject unverified admins, and isolate confidential payloads', async () => {
    const store = new InMemoryQuestionBankStore();
    await runQuestionBankMigration({
      dryRun: false,
      env: testEnv,
      store,
      timestampIso: '2026-06-01T10:00:00.000Z',
      runId: 'mig_http',
    });

    const roleMap: Record<
      string,
      { uid: string; email: string; email_verified: boolean; role: ServerUserRole }
    > = {
      [fakeToken('student')]: {
        uid: 'u-stu',
        email: 'stu@example.com',
        email_verified: true,
        role: 'student',
      },
      [fakeToken('reviewer')]: {
        uid: 'u-rev',
        email: 'rev@example.com',
        email_verified: true,
        role: 'reviewer',
      },
      [fakeToken('unverified_admin')]: {
        uid: 'u-unv',
        email: 'adm@example.com',
        email_verified: false,
        role: 'admin',
      },
      [fakeToken('admin')]: {
        uid: 'u-adm',
        email: 'adm@example.com',
        email_verified: true,
        role: 'admin',
      },
    };

    const injectedAuth = createAuthMiddleware({
      env: testEnv,
      verifyToken: async (idToken: string) => {
        const entry = roleMap[idToken];
        if (!entry) throw new Error('Invalid');
        return {
          uid: entry.uid,
          email: entry.email,
          email_verified: entry.email_verified,
          sub: entry.uid,
          iss: 'https://securetoken.google.com/magnificent-era-14flp',
          aud: 'magnificent-era-14flp',
          exp: Math.floor(Date.now() / 1000) + 3600,
          iat: Math.floor(Date.now() / 1000),
          auth_time: Math.floor(Date.now() / 1000),
          firebase: { identities: {}, sign_in_provider: 'google.com' },
        } as DecodedIdToken;
      },
      resolveRole: async (decoded: DecodedIdToken) => {
        const matched = Object.values(roleMap).find((e) => e.uid === decoded.uid);
        return matched ? matched.role : 'student';
      },
    });

    const app = createServerApp({
      env: testEnv,
      apiOptions: {
        authMiddleware: injectedAuth,
        questionBankStore: store,
      },
    });

    await withServer(app, async (baseUrl) => {
      // Public student-safe reads are intentionally anonymous; confidential data remains server-only.
      const unauth = await fetch(`${baseUrl}/api/question-bank/public`);
      assert.equal(unauth.status, 200);
      const anonymousBody = await unauth.text();
      assert.ok(!anonymousBody.includes('"canonicalAnswer"'));
      assert.ok(!anonymousBody.includes('"evaluator"'));
      assert.ok(!anonymousBody.includes('"workedSolution"'));
      assert.ok(!anonymousBody.includes('"isCorrect"'));

      // Student public read succeeds with zero confidential fields
      const stuPublic = await fetch(`${baseUrl}/api/question-bank/public?limit=15`, {
        headers: { Authorization: `Bearer ${fakeToken('student')}` },
      });
      assert.equal(stuPublic.status, 200);
      const stuBodyText = await stuPublic.text();
      assert.ok(!stuBodyText.includes('"canonicalAnswer"'));
      assert.ok(!stuBodyText.includes('"evaluator"'));
      assert.ok(!stuBodyText.includes('"workedSolution"'));
      assert.ok(!stuBodyText.includes('"isCorrect"'));

      // Student probing unpublished, confidential, validation, or migration routes rejected 403
      assert.equal(
        (
          await fetch(`${baseUrl}/api/question-bank/public?includeUnpublished=true`, {
            headers: { Authorization: `Bearer ${fakeToken('student')}` },
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/question-bank/confidential/p1_number_bonds_10_guided_1`, {
            headers: { Authorization: `Bearer ${fakeToken('student')}` },
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/question-bank/validation`, {
            headers: { Authorization: `Bearer ${fakeToken('student')}` },
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/question-bank/migration/dry-run`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${fakeToken('student')}` },
          })
        ).status,
        403,
      );

      // Unverified admin denied 403 on migration execute
      const unvExec = await fetch(`${baseUrl}/api/question-bank/migration/execute`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${fakeToken('unverified_admin')}` },
      });
      assert.equal(unvExec.status, 403);

      // Verified reviewer can access confidential detail, validation, and dry-run, but NOT execute
      const revPubUnpub = await fetch(
        `${baseUrl}/api/question-bank/public?includeUnpublished=true&limit=10`,
        {
          headers: { Authorization: `Bearer ${fakeToken('reviewer')}` },
        },
      );
      assert.equal(revPubUnpub.status, 200);

      const firstPublished = (JSON.parse(stuBodyText) as { items: { questionId: string }[] })
        .items[0];
      const revConf = await fetch(
        `${baseUrl}/api/question-bank/confidential/${firstPublished.questionId}`,
        {
          headers: { Authorization: `Bearer ${fakeToken('reviewer')}` },
        },
      );
      assert.equal(revConf.status, 200);
      const revConfJson = (await revConf.json()) as {
        confidentialRecord: { canonicalAnswer: string; hintLadder: { L4: string } };
        versions: unknown[];
      };
      assert.ok(revConfJson.confidentialRecord.canonicalAnswer.length > 0);
      assert.ok(revConfJson.confidentialRecord.hintLadder.L4.length > 0);
      assert.ok(revConfJson.versions.length >= 1);

      const revDry = await fetch(`${baseUrl}/api/question-bank/migration/dry-run`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${fakeToken('reviewer')}` },
      });
      assert.equal(revDry.status, 200);

      const revExec = await fetch(`${baseUrl}/api/question-bank/migration/execute`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${fakeToken('reviewer')}` },
      });
      assert.equal(revExec.status, 403);

      // Verified admin executes idempotent re-run cleanly
      const admExec = await fetch(`${baseUrl}/api/question-bank/migration/execute`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${fakeToken('admin')}` },
      });
      assert.equal(admExec.status, 200);
      const admExecJson = (await admExec.json()) as {
        report: { dryRun: boolean; counts: { unchangedSkippedCount: number; createdCount: number } };
      };
      assert.equal(admExecJson.report.dryRun, false);
      assert.equal(admExecJson.report.counts.createdCount, 0);
      assert.equal(admExecJson.report.counts.unchangedSkippedCount, 444);
    });
  });

  // 7. Firestore rules security validation via @firebase/eslint-plugin-security-rules
  await test('firestore.rules passes @firebase/eslint-plugin-security-rules with zero errors or warnings', () => {
    const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
    const rulesSource = fs.readFileSync(rulesPath, 'utf8');
    const linter = new Linter({ configType: 'flat' });
    const lintMessages = linter.verify(
      rulesSource,
      [securityRulesPlugin.configs['flat/recommended'] as Record<string, unknown>],
      'firestore.rules',
    );
    assert.deepEqual(lintMessages, []);
  });

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`\nPhase 1 Question Bank Tests: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal Question Bank test error:', err);
  process.exit(1);
});
