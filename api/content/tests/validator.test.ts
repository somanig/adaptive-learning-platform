import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HINT_LEAK_AUDIT_DECISIONS,
  NEAR_DUPLICATE_AUDIT_DECISIONS,
  PLACEHOLDER_HINT_AUDIT_ENTRIES,
} from '../lib/questionBankAudit';
import { prepareQuestionBankMigrationData } from '../lib/questionBankMigrationPrepare';

const prepared = prepareQuestionBankMigrationData({
  targetFirebaseProjectId: null,
  targetFirestoreDatabaseId: null,
  timestampIso: '2026-12-27T12:22:00.000Z',
  runId: 'validator_audit_check',
});

test('44 approved_published questions audited: 43 student-safe published plus p4_ang_g1 quarantined', () => {
  const { report, bundles } = prepared;
  const rawApproved = bundles.filter(
    (b) => b.publicRecord.approvalStatus === 'approved_published',
  );
  assert.equal(rawApproved.length, 44);

  for (const b of rawApproved) {
    const codes = new Set(b.validationRecord.issues.map((i) => i.code));
    assert.ok(!codes.has('MISSING_OR_UNKNOWN_SYLLABUS_TOPIC'));
    assert.ok(!codes.has('COHORT_SYLLABUS_MISMATCH'));
    assert.ok(!codes.has('LEGACY_DEMO_NEEDS_REMAPPING'));
    assert.equal(b.validationRecord.isValid, true);
  }

  const approvedWithHintWarnings = rawApproved.filter((b) =>
    b.validationRecord.issues.some((i) => i.code === 'HINT_ANSWER_LEAK_WARNING'),
  );
  assert.deepEqual(
    approvedWithHintWarnings.map((b) => b.publicRecord.questionId).sort(),
    ['p1_number_bonds_10_retention_1', 'p4_ang_g1'],
  );

  const p1Ret = approvedWithHintWarnings.find(
    (b) => b.publicRecord.questionId === 'p1_number_bonds_10_retention_1',
  );
  assert.ok(p1Ret);
  const p1LeakIss = p1Ret.validationRecord.issues.find(
    (i) => i.code === 'HINT_ANSWER_LEAK_WARNING',
  );
  assert.ok(p1LeakIss);
  assert.equal(p1LeakIss.auditClassification, 'false_positive');
  assert.equal(p1Ret.publicRecord.publicationStatus, 'published');
  assert.equal(p1Ret.publicRecord.quarantineStatus, 'none');

  const p4Ang = approvedWithHintWarnings.find(
    (b) => b.publicRecord.questionId === 'p4_ang_g1',
  );
  assert.ok(p4Ang);
  const p4LeakIss = p4Ang.validationRecord.issues.find(
    (i) => i.code === 'HINT_ANSWER_LEAK_WARNING',
  );
  assert.ok(p4LeakIss);
  assert.equal(p4LeakIss.auditClassification, 'ambiguous_human_review');
  assert.equal(p4Ang.publicRecord.publicationStatus, 'unpublished_draft');
  assert.equal(p4Ang.publicRecord.isActive, false);
  assert.equal(p4Ang.publicRecord.quarantineStatus, 'quarantined_human_review');
  assert.equal(p4Ang.publicRecord.requiresHumanReview, true);

  assert.equal(report.counts.publishedStudentSafeCount, 43);
});

test('all 39 hint leak warnings are classified and confirmed leaks are quarantined', () => {
  const { report, bundles } = prepared;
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

test('all 16 legacy placeholder hint items are reviewed and remain non-leaking', () => {
  const { bundles } = prepared;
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

  const unpublishedPlaceholders = placeholders.filter(
    (b) => b.publicRecord.approvalStatus !== 'approved_published',
  );
  assert.equal(unpublishedPlaceholders.length, 5);
  assert.ok(unpublishedPlaceholders.every((b) => b.publicRecord.publicationStatus !== 'published'));
});

test('near-duplicate pair, 12 disambiguated IDs and 4 legacy ratio items are handled accurately', () => {
  const { bundles } = prepared;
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

  const disambiguated = bundles.filter(
    (b) => b.confidentialRecord.duplicateMetadata.collidingSourceItemId,
  );
  assert.equal(disambiguated.length, 12);
  assert.ok(
    disambiguated.every(
      (b) => b.publicRecord.questionId === `${b.publicRecord.objectiveId}__${b.publicRecord.legacyItemId}`,
    ),
  );

  const ratioItems = bundles.filter((b) => b.publicRecord.objectiveId === 'p5s_ratio_basics');
  assert.equal(ratioItems.length, 4);
  for (const r of ratioItems) {
    assert.equal(r.publicRecord.publicationStatus, 'unpublished_draft');
    assert.equal(r.publicRecord.isActive, false);
    assert.equal(r.publicRecord.quarantineStatus, 'quarantined_legacy_mapping');
    assert.equal(r.publicRecord.requiresHumanReview, true);
  }
});
