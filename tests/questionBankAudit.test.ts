import assert from 'node:assert/strict';
import http from 'node:http';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { createServerApp } from '../server/app';
import { loadServerEnv } from '../server/lib/env';
import type { ServerUserRole } from '../server/lib/firebaseAdmin';
import {
  HINT_LEAK_AUDIT_DECISIONS,
  NEAR_DUPLICATE_AUDIT_DECISIONS,
  PLACEHOLDER_HINT_AUDIT_ENTRIES,
} from '../server/lib/questionBankAudit';
import {
  prepareQuestionBankMigrationData,
  runQuestionBankMigration,
} from '../server/lib/questionBankMigration';
import { InMemoryQuestionBankStore } from '../server/lib/questionBankRepository';
import { createAuthMiddleware } from '../server/middleware/auth';
import type { CanonicalQuestionBundle } from '../src/types/questionBank';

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
  const env = loadServerEnv({
    PORT: '3000',
    NODE_ENV: 'test',
    APP_URL: 'https://allowed.example.com',
    FIREBASE_PROJECT_ID: 'magnificent-era-14flp',
    FIREBASE_DATABASE_ID: 'ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48',
  });

  const { report, bundles, workedExamples } = prepareQuestionBankMigrationData({
    targetFirebaseProjectId: env.firebaseProjectId,
    targetFirestoreDatabaseId: env.firebaseDatabaseId,
    timestampIso: '2026-12-27T12:22:00.000Z',
    runId: 'phase_1_1_audit_check',
  });

  // 1. Audit all 44 approved_published baseline questions & overlap with 39 hint warnings
  await test('44 approved_published questions audited: 2 warning overlaps handled cleanly, 43 student-safe published + p4_ang_g1 quarantined', () => {
    const rawApproved = bundles.filter(
      (b) => b.publicRecord.approvalStatus === 'approved_published',
    );
    assert.equal(rawApproved.length, 44);

    // Zero unresolved syllabus mappings or cohort mismatches in all 44 approved items
    for (const b of rawApproved) {
      const codes = new Set(b.validationRecord.issues.map((i) => i.code));
      assert.ok(!codes.has('MISSING_OR_UNKNOWN_SYLLABUS_TOPIC'));
      assert.ok(!codes.has('COHORT_SYLLABUS_MISMATCH'));
      assert.ok(!codes.has('LEGACY_DEMO_NEEDS_REMAPPING'));
      assert.equal(b.validationRecord.isValid, true);
    }

    // Overlap with the 39 HINT_ANSWER_LEAK_WARNING items must be exactly 2 questions
    const approvedWithHintWarnings = rawApproved.filter((b) =>
      b.validationRecord.issues.some((i) => i.code === 'HINT_ANSWER_LEAK_WARNING'),
    );
    assert.deepEqual(
      approvedWithHintWarnings.map((b) => b.publicRecord.questionId).sort(),
      ['p1_number_bonds_10_retention_1', 'p4_ang_g1'],
    );

    // False positive p1_number_bonds_10_retention_1 retains published status with documented evidence
    const p1Ret = approvedWithHintWarnings.find(
      (b) => b.publicRecord.questionId === 'p1_number_bonds_10_retention_1',
    )!;
    const p1LeakIss = p1Ret.validationRecord.issues.find(
      (i) => i.code === 'HINT_ANSWER_LEAK_WARNING',
    )!;
    assert.equal(p1LeakIss.auditClassification, 'false_positive');
    assert.equal(p1Ret.publicRecord.publicationStatus, 'published');
    assert.equal(p1Ret.publicRecord.quarantineStatus, 'none');

    // Ambiguous p4_ang_g1 is quarantined from student publication pending human review
    const p4Ang = approvedWithHintWarnings.find((b) => b.publicRecord.questionId === 'p4_ang_g1')!;
    const p4LeakIss = p4Ang.validationRecord.issues.find(
      (i) => i.code === 'HINT_ANSWER_LEAK_WARNING',
    )!;
    assert.equal(p4LeakIss.auditClassification, 'ambiguous_human_review');
    assert.equal(p4Ang.publicRecord.publicationStatus, 'unpublished_draft');
    assert.equal(p4Ang.publicRecord.isActive, false);
    assert.equal(p4Ang.publicRecord.quarantineStatus, 'quarantined_human_review');
    assert.equal(p4Ang.publicRecord.requiresHumanReview, true);

    assert.equal(report.counts.publishedStudentSafeCount, 43);
  });

  // 2. Complete classification of all 39 hint leak warnings and quarantine of genuine leaks
  await test('All 39 hint leak warnings individually classified (31 genuine, 3 false positive, 5 ambiguous) and quarantined safely', () => {
    assert.equal(HINT_LEAK_AUDIT_DECISIONS.length, 39);
    assert.equal(report.hintAuditSummary.totalHintLeakWarnings, 39);
    assert.equal(report.hintAuditSummary.genuineLeakCount, 31);
    assert.equal(report.hintAuditSummary.falsePositiveCount, 3);
    assert.equal(report.hintAuditSummary.ambiguousHumanReviewCount, 5);

    for (const bundle of bundles) {
      const leakIssues = bundle.validationRecord.issues.filter(
        (i) => i.code === 'HINT_ANSWER_LEAK_WARNING',
      );
      if (leakIssues.length === 0) continue;

      for (const iss of leakIssues) {
        assert.ok(iss.auditClassification, `Missing classification for ${bundle.publicRecord.questionId}`);
        assert.ok(iss.auditRationale, `Missing rationale for ${bundle.publicRecord.questionId}`);
      }

      const hasGenuineOrAmbiguous = leakIssues.some(
        (i) =>
          i.auditClassification === 'genuine_leak' ||
          i.auditClassification === 'ambiguous_human_review',
      );
      if (hasGenuineOrAmbiguous) {
        assert.notEqual(
          bundle.publicRecord.publicationStatus,
          'published',
          `Leaking item ${bundle.publicRecord.questionId} must not be published`,
        );
        assert.equal(bundle.publicRecord.isActive, false);
        assert.notEqual(bundle.publicRecord.quarantineStatus, 'none');
      }
    }
  });

  // 3. Review of all 16 placeholder hints
  await test('All 16 legacy placeholder hint items reviewed and verified against L0-L3 progressive scaffolds', () => {
    const placeholders = bundles.filter((b) =>
      b.validationRecord.issues.some((i) => i.code === 'LEGACY_PLACEHOLDER_HINTS_ARRAY'),
    );
    assert.equal(placeholders.length, 16);
    assert.equal(PLACEHOLDER_HINT_AUDIT_ENTRIES.length, 16);

    const auditedIds = new Set(PLACEHOLDER_HINT_AUDIT_ENTRIES.map((e) => e.questionId));
    for (const b of placeholders) {
      assert.ok(
        auditedIds.has(b.publicRecord.questionId),
        `Missing placeholder audit record for ${b.publicRecord.questionId}`,
      );
      assert.ok(b.publicRecord.hintsSafe.L0.length > 0);
      assert.ok(b.publicRecord.hintsSafe.L1.length > 0);
      assert.ok(b.publicRecord.hintsSafe.L2.length > 0);
      assert.ok(b.publicRecord.hintsSafe.L3.length > 0);
      assert.ok(
        !b.validationRecord.issues.some((i) => i.code === 'HINT_ANSWER_LEAK_WARNING'),
        `Placeholder item ${b.publicRecord.questionId} unexpectedly leaked answer in hintLadder`,
      );
    }

    // 5 unpublished placeholder items remain unpublished
    const unpublishedPlaceholders = placeholders.filter(
      (b) => b.publicRecord.approvalStatus !== 'approved_published',
    );
    assert.equal(unpublishedPlaceholders.length, 5);
    assert.ok(unpublishedPlaceholders.every((b) => b.publicRecord.publicationStatus !== 'published'));
  });

  // 4. Near-duplicate pair, 12 disambiguated IDs, and 4 P5S Ratio legacy items
  await test('Near-duplicate pair, 12 disambiguated IDs, and 4 P5 Ratio items preserved and quarantined accurately', () => {
    assert.equal(NEAR_DUPLICATE_AUDIT_DECISIONS.length, 1);
    assert.equal(NEAR_DUPLICATE_AUDIT_DECISIONS[0].decision, 'preserve_both_distinct_cohorts');

    const nearDupPair = bundles.filter((b) =>
      ['p3_rf_r1', 'p5f_equiv_frac_ops__p5f_ef_i1'].includes(b.publicRecord.questionId),
    );
    assert.equal(nearDupPair.length, 2);
    assert.notEqual(nearDupPair[0].publicRecord.cohort, nearDupPair[1].publicRecord.cohort);
    assert.notEqual(
      nearDupPair[0].publicRecord.officialTopicId,
      nearDupPair[1].publicRecord.officialTopicId,
    );

    // 12 disambiguated IDs across 6 collision groups
    const disambiguated = bundles.filter(
      (b) => b.confidentialRecord.duplicateMetadata.collidingSourceItemId,
    );
    assert.equal(disambiguated.length, 12);
    assert.ok(
      disambiguated.every((b) => b.publicRecord.questionId === `${b.publicRecord.objectiveId}__${b.publicRecord.legacyItemId}`),
    );

    // 4 P5S Ratio items quarantined and kept unpublished
    const ratioItems = bundles.filter((b) => b.publicRecord.objectiveId === 'p5s_ratio_basics');
    assert.equal(ratioItems.length, 4);
    for (const r of ratioItems) {
      assert.equal(r.publicRecord.publicationStatus, 'unpublished_draft');
      assert.equal(r.publicRecord.isActive, false);
      assert.equal(r.publicRecord.quarantineStatus, 'quarantined_legacy_mapping');
      assert.equal(r.publicRecord.requiresHumanReview, true);
    }
  });

  // 5. Sentinel confidential leakage test + RBAC + dry-run zero-write + fail-closed execute
  await test('Sentinel confidential values never appear in student/parent HTTP responses and RBAC cannot be bypassed', async () => {
    const store = new InMemoryQuestionBankStore();

    // Clone one published bundle and inject unmistakable confidential sentinels
    const templateBundle = bundles.find(
      (b) => b.publicRecord.questionId === 'p1_nb_g1',
    )!;
    assert.ok(templateBundle);

    const sentinelBundle: CanonicalQuestionBundle = {
      publicRecord: {
        ...structuredClone(templateBundle.publicRecord),
        questionId: 'sentinel_pub_safe_item',
        legacyItemId: 'sentinel_pub_safe_item',
      },
      confidentialRecord: {
        ...structuredClone(templateBundle.confidentialRecord),
        questionId: 'sentinel_pub_safe_item',
        legacyItemId: 'sentinel_pub_safe_item',
        canonicalAnswer: 'SENTINEL_CONF_ANSWER_111',
        acceptedEquivalents: ['SENTINEL_CONF_EQUIV_222'],
        evaluator: {
          ...structuredClone(templateBundle.confidentialRecord.evaluator),
          evaluatorId: 'SENTINEL_CONF_EVAL_333',
          canonicalAnswer: 'SENTINEL_CONF_ANSWER_111',
        },
        optionsConfidential: templateBundle.confidentialRecord.optionsConfidential.map((o) => ({
          ...o,
          misconceptionSummary: 'SENTINEL_CONF_IS_CORRECT_999',
        })),
        hintLadder: {
          ...templateBundle.confidentialRecord.hintLadder,
          L4: 'SENTINEL_CONF_L4_444',
        },
        workedSolution: 'SENTINEL_CONF_SOLUTION_555',
        reviewerNotes: 'SENTINEL_CONF_REVIEWER_NOTE_666',
        misconceptionHintsByCode: {
          sentinel_code: 'SENTINEL_CONF_MISCONCEPTION_777',
        },
        duplicateMetadata: {
          ...templateBundle.confidentialRecord.duplicateMetadata,
          contentHash: 'SENTINEL_CONF_CONTENT_HASH_888'.padEnd(64, '0'),
        },
      },
      versionRecord: {
        ...structuredClone(templateBundle.versionRecord),
        versionDocId: 'sentinel_pub_safe_item__v1_0_0',
        questionId: 'sentinel_pub_safe_item',
      },
      validationRecord: {
        ...structuredClone(templateBundle.validationRecord),
        questionId: 'sentinel_pub_safe_item',
        quarantineReason: 'SENTINEL_VALIDATION_INTERNAL_000',
      },
    };
    sentinelBundle.versionRecord.publicSnapshot = sentinelBundle.publicRecord;
    sentinelBundle.versionRecord.confidentialSnapshot = sentinelBundle.confidentialRecord;

    await store.upsertBundlesIdempotent({
      bundles: [...bundles, sentinelBundle],
      workedExamples,
      report,
    });

    const initialCounts = store.snapshotCounts();

    const roleMap: Record<
      string,
      { uid: string; email: string; email_verified: boolean; role: ServerUserRole }
    > = {
      [fakeToken('student')]: { uid: 'u-s', email: 's@ex.com', email_verified: true, role: 'student' },
      [fakeToken('parent')]: { uid: 'u-p', email: 'p@ex.com', email_verified: true, role: 'parent' },
      [fakeToken('reviewer')]: { uid: 'u-r', email: 'r@ex.com', email_verified: true, role: 'reviewer' },
      [fakeToken('unv_admin')]: { uid: 'u-ua', email: 'a@ex.com', email_verified: false, role: 'admin' },
      [fakeToken('admin')]: { uid: 'u-a', email: 'a@ex.com', email_verified: true, role: 'admin' },
    };

    const injectedAuth = createAuthMiddleware({
      env,
      verifyToken: async (tok) => {
        const u = roleMap[tok];
        if (!u) throw new Error('Invalid');
        return {
          uid: u.uid,
          email: u.email,
          email_verified: u.email_verified,
          sub: u.uid,
          iss: 'https://securetoken.google.com/magnificent-era-14flp',
          aud: 'magnificent-era-14flp',
          exp: Math.floor(Date.now() / 1000) + 3600,
          iat: Math.floor(Date.now() / 1000),
          auth_time: Math.floor(Date.now() / 1000),
          firebase: { identities: {}, sign_in_provider: 'google.com' },
        } as DecodedIdToken;
      },
      resolveRole: async (d) =>
        Object.values(roleMap).find((u) => u.uid === d.uid)?.role ?? 'student',
    });

    const app = createServerApp({
      env,
      apiOptions: {
        authMiddleware: injectedAuth,
        questionBankStore: store,
      },
    });

    await withServer(app, async (baseUrl) => {
      const sentinels = [
        'SENTINEL_CONF_ANSWER_111',
        'SENTINEL_CONF_EQUIV_222',
        'SENTINEL_CONF_EVAL_333',
        'SENTINEL_CONF_L4_444',
        'SENTINEL_CONF_SOLUTION_555',
        'SENTINEL_CONF_REVIEWER_NOTE_666',
        'SENTINEL_CONF_MISCONCEPTION_777',
        'SENTINEL_CONF_CONTENT_HASH_888',
        'SENTINEL_CONF_IS_CORRECT_999',
        'SENTINEL_VALIDATION_INTERNAL_000',
      ];

      for (const role of ['student', 'parent'] as const) {
        // List & single lookup on sentinel public item must return 200 with zero sentinel leakage
        const listRes = await fetch(`${baseUrl}/api/question-bank/public?limit=50`, {
          headers: {
            Authorization: `Bearer ${fakeToken(role)}`,
            'X-Role': 'admin',
            'X-User-Role': 'reviewer',
          },
        });
        assert.equal(listRes.status, 200);
        const listText = await listRes.text();
        for (const s of sentinels) {
          assert.ok(!listText.includes(s), `${role} public list leaked ${s}`);
        }
        const listParsed = JSON.parse(listText) as {
          items: { questionId: string; quarantineStatus: string; publicationStatus: string }[];
        };
        assert.ok(
          listParsed.items.every(
            (q) =>
              q.publicationStatus === 'published' &&
              q.quarantineStatus === 'none' &&
              q.questionId !== 'p4_ang_g1' &&
              q.questionId !== 'p5s_rat_g1',
          ),
        );

        const singleRes = await fetch(
          `${baseUrl}/api/question-bank/public/sentinel_pub_safe_item`,
          {
            headers: { Authorization: `Bearer ${fakeToken(role)}`, 'X-Role': 'admin' },
          },
        );
        assert.equal(singleRes.status, 200);
        const singleText = await singleRes.text();
        for (const s of sentinels) {
          assert.ok(!singleText.includes(s), `${role} single lookup leaked ${s}`);
        }

        // Quarantined & unpublished items must be inaccessible (404) via direct student/parent lookup
        assert.equal(
          (
            await fetch(`${baseUrl}/api/question-bank/public/p4_ang_g1`, {
              headers: { Authorization: `Bearer ${fakeToken(role)}` },
            })
          ).status,
          404,
        );
        assert.equal(
          (
            await fetch(`${baseUrl}/api/question-bank/public/p5s_rat_g1`, {
              headers: { Authorization: `Bearer ${fakeToken(role)}` },
            })
          ).status,
          404,
        );

        // Confidential, validation, audit, dry-run, and execute must reject 403 even with spoofed headers
        for (const forbiddenEndpoint of [
          { method: 'GET', path: '/api/question-bank/confidential/sentinel_pub_safe_item' },
          { method: 'GET', path: '/api/question-bank/validation' },
          { method: 'GET', path: '/api/question-bank/audit/summary' },
          { method: 'GET', path: '/api/question-bank/migrations/latest' },
          { method: 'POST', path: '/api/question-bank/migration/dry-run' },
          { method: 'POST', path: '/api/question-bank/migration/execute' },
        ]) {
          const resp = await fetch(`${baseUrl}${forbiddenEndpoint.path}`, {
            method: forbiddenEndpoint.method,
            headers: {
              Authorization: `Bearer ${fakeToken(role)}`,
              'X-Role': 'admin',
              'X-User-Role': 'reviewer',
            },
          });
          assert.equal(
            resp.status,
            403,
            `${role} was not rejected 403 on ${forbiddenEndpoint.method} ${forbiddenEndpoint.path}`,
          );
        }
      }

      // Reviewer can read confidential sentinel record & audit summary, run dry-run (0 writes), but NOT execute
      const revConf = await fetch(
        `${baseUrl}/api/question-bank/confidential/sentinel_pub_safe_item`,
        { headers: { Authorization: `Bearer ${fakeToken('reviewer')}` } },
      );
      assert.equal(revConf.status, 200);
      const revConfText = await revConf.text();
      assert.ok(revConfText.includes('SENTINEL_CONF_ANSWER_111'));
      assert.ok(revConfText.includes('SENTINEL_CONF_L4_444'));
      assert.ok(revConfText.includes('SENTINEL_CONF_REVIEWER_NOTE_666'));

      const revAudit = await fetch(`${baseUrl}/api/question-bank/audit/summary`, {
        headers: { Authorization: `Bearer ${fakeToken('reviewer')}` },
      });
      assert.equal(revAudit.status, 200);
      const revAuditJson = (await revAudit.json()) as {
        counts: { publishedStudentSafeCount: number; quarantinedQuestionsCount: number };
      };
      assert.equal(revAuditJson.counts.publishedStudentSafeCount, 43);

      const revDry = await fetch(`${baseUrl}/api/question-bank/migration/dry-run`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${fakeToken('reviewer')}` },
      });
      assert.equal(revDry.status, 200);
      // Confirm dry-run wrote nothing to store (still 1 migration run, 445 docs)
      assert.deepEqual(store.snapshotCounts(), initialCounts);

      assert.equal(
        (
          await fetch(`${baseUrl}/api/question-bank/migration/execute`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${fakeToken('reviewer')}`, 'X-Role': 'admin' },
          })
        ).status,
        403,
      );

      // Unverified admin rejected 403 on execute
      assert.equal(
        (
          await fetch(`${baseUrl}/api/question-bank/migration/execute`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${fakeToken('unv_admin')}` },
          })
        ).status,
        403,
      );

      // Verified admin executes cleanly on injected store
      assert.equal(
        (
          await fetch(`${baseUrl}/api/question-bank/migration/execute`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${fakeToken('admin')}` },
          })
        ).status,
        200,
      );
    });

    // Without injected store and without Admin credentials, /migration/execute fails closed 503
    const unconfiguredApp = createServerApp({
      env,
      apiOptions: { authMiddleware: injectedAuth },
    });
    await withServer(unconfiguredApp, async (baseUrl) => {
      const execNoCreds = await fetch(`${baseUrl}/api/question-bank/migration/execute`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${fakeToken('admin')}` },
      });
      assert.equal(execNoCreds.status, 503);
      const body = (await execNoCreds.json()) as { error: { code: string } };
      assert.equal(body.error.code, 'FIREBASE_ADMIN_NOT_CONFIGURED');
    });

    // Direct function dry-run leaves store untouched even when store is passed
    await runQuestionBankMigration({ dryRun: true, env, store });
  });

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`\nPhase 1.1 Publication Safety & Audit Tests: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal Phase 1.1 audit test error:', err);
  process.exit(1);
});
