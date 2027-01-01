import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decideItemReview, submitItemForReview } from '../../content/reviewSignoff';
import { releaseObjectives } from '../../content/reviewRelease';
import { seedBankItem, fixedOptions } from '../../content/tests/reviewReleaseFixtures';
import { SAMPLE_LEARNER_PROFILE, SAMPLE_NOW, createTestApp, requestJson, seedGuardianLink, VALID_TOKEN } from './helpers';
import { assertSameShape, loadReplySample } from './replyShape';

const REVIEWER = { id: 'reviewer-a', role: 'reviewer' as const };
const ADMIN_ACTOR = { id: 'admin-a', role: 'admin' as const };

const ANSWER_BODY = {
  attemptId: 'attempt-a',
  curriculumId: 'obj-1',
  answer: '7',
  question: {
    text: 'What is 2 + 5?',
    answer: '7',
    format: 'numeric',
    steps: ['Synthetic step.'],
  },
};

const PENDING_LINK = {
  id: 'pending-link-1',
  guardianId: null,
  learnerId: 'student-a',
  linkCode: 'ABC234',
  status: 'pending' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

async function seedPendingLink(guardian: ReturnType<typeof createTestApp>['guardian']): Promise<void> {
  await guardian.createPendingLink(PENDING_LINK);
}

async function seedPracticeConsent(test: ReturnType<typeof createTestApp>, learnerId = 'student-a'): Promise<void> {
  await seedGuardianLink(test.guardian, 'guardian-a', learnerId);
  await test.guardian.createConsent({
    id: `consent-${learnerId}`,
    learnerId,
    guardianId: 'guardian-a',
    scope: 'practice',
    version: '1',
    grantedAt: '2026-01-01T00:02:00.000Z',
    withdrawnAt: null,
  });
}

async function seedApprovedItem(
  content: ReturnType<typeof createTestApp>['content'],
  id = 'item-1',
  objectiveId = 'obj-1',
): Promise<void> {
  await seedBankItem(content, id, objectiveId);
  await submitItemForReview(content, id, REVIEWER, fixedOptions('submit-' + id));
  await decideItemReview(content, id, 'approve', 'Synthetic approval.', REVIEWER, fixedOptions('approve-' + id));
}

async function seedExportRecords(test: ReturnType<typeof createTestApp>): Promise<void> {
  await seedGuardianLink(test.guardian, 'guardian-a', 'student-a');
  await test.guardian.putLearnerProfile(SAMPLE_LEARNER_PROFILE);
  await test.guardian.createConsent({
    id: 'consent-1',
    learnerId: 'student-a',
    guardianId: 'guardian-a',
    scope: 'practice',
    version: '1',
    grantedAt: '2026-01-01T00:02:00.000Z',
    withdrawnAt: null,
  });
  test.guardian.seedLearnerAttempt({
    id: 'attempt-1',
    learnerId: 'student-a',
    curriculumId: 'obj-1',
    difficulty: null,
    answerText: '7',
    outcome: 'correct',
    createdAt: '2026-01-06T09:00:00.000Z',
  });
  test.learnerRecords.seedIdentityRow({ id: 'student-a', role: 'student', createdAt: '2026-01-01T00:00:00.000Z' });
  test.learnerRecords.seedSession({
    id: 'session-1',
    learnerId: 'student-a',
    kind: 'practice',
    objectiveId: 'obj-1',
    startedAt: '2026-01-06T09:00:00.000Z',
    endedAt: null,
  });
  test.learnerRecords.seedPracticeAttempt({
    id: 'attempt-1',
    learnerId: 'student-a',
    sessionId: 'session-1',
    itemId: null,
    generatedItemId: 'gen-1',
    response: '7',
    correct: true,
    timeMs: 1_000,
    hintsUsed: 0,
    misconceptionCode: null,
    practiceMethod: null,
    at: '2026-01-06T09:00:00.000Z',
  });
  test.learnerRecords.seedMisconceptionEvent({
    id: 'misconception-1',
    learnerId: 'student-a',
    objectiveId: 'obj-1',
    code: 'slip',
    attemptId: 'attempt-1',
    at: '2026-01-06T09:00:00.000Z',
  });
  test.learnerRecords.seedMastery({
    learnerId: 'student-a',
    objectiveId: 'obj-1',
    state: 'secure',
    evidenceCount: 1,
    lastSeen: '2026-01-06T09:00:00.000Z',
    nextReviewAt: null,
    strength: 0.8,
    progressJson: '{}',
  });
  test.learnerRecords.seedMasteryAppliedAttempt({
    learnerId: 'student-a',
    attemptId: 'attempt-1',
    appliedAt: '2026-01-06T09:00:00.000Z',
  });
}

const CASES = [
  {
    routeId: 'practice.answer.create',
    run: async () => {
      const test = createTestApp({ subject: 'student-a', overrides: { now: SAMPLE_NOW } });
      await seedPracticeConsent(test);
      return test.app.fetch(requestJson('/api/practice/answer', 'POST', VALID_TOKEN, ANSWER_BODY));
    },
  },
  {
    routeId: 'guardian.link.create',
    run: async () => {
      const { app, guardian } = createTestApp({ subject: 'guardian-a', overrides: { now: SAMPLE_NOW } });
      await seedPendingLink(guardian);
      return app.fetch(requestJson('/api/guardian/link', 'POST', VALID_TOKEN, { code: 'ABC234' }));
    },
  },
  {
    routeId: 'guardian.export.create',
    run: async () => {
      const test = createTestApp({ subject: 'guardian-a', overrides: { now: SAMPLE_NOW } });
      await seedExportRecords(test);
      return test.app.fetch(requestJson('/api/guardian/export', 'POST', VALID_TOKEN, { learnerId: 'student-a' }));
    },
  },
  {
    routeId: 'guardian.delete.create',
    run: async () => {
      const test = createTestApp({ subject: 'guardian-a', overrides: { now: SAMPLE_NOW } });
      await seedExportRecords(test);
      return test.app.fetch(requestJson('/api/guardian/delete', 'POST', VALID_TOKEN, { learnerId: 'student-a' }));
    },
  },
  {
    routeId: 'admin.accounts.update',
    run: async () => {
      const { app } = createTestApp({ subject: 'admin-a', overrides: { now: SAMPLE_NOW } });
      return app.fetch(
        requestJson('/api/admin/accounts/student-b', 'PATCH', VALID_TOKEN, { role: 'guardian' }),
      );
    },
  },
  {
    routeId: 'admin.students.profile.update',
    run: async () => {
      const { app, guardian } = createTestApp({ subject: 'admin-a', overrides: { now: SAMPLE_NOW } });
      guardian.seedLearnerProfile(SAMPLE_LEARNER_PROFILE);
      return app.fetch(
        requestJson('/api/admin/students/student-a/profile', 'PATCH', VALID_TOKEN, {
          level: 5,
          pathway: 'standard',
        }),
      );
    },
  },
  {
    routeId: 'admin.review.decision.create',
    run: async () => {
      const { app, admin } = createTestApp({ subject: 'admin-a', overrides: { now: SAMPLE_NOW } });
      admin.putReviewQueueItem({
        id: 'question-1',
        topicId: 'topic-1',
        ordinal: 1,
        purpose: 'practice',
        prompt: 'What is 2 + 5?',
        answer: '7',
        digest: 'digest-1',
        reviewPass: 1,
        valid: true,
        publicationStatus: 'draft',
        quarantineStatus: 'none',
        requiresHumanReview: false,
        answerSelfCheckPassed: true,
      });
      return app.fetch(
        requestJson('/api/review/topic-1/question-1', 'POST', VALID_TOKEN, {
          dimension: 'mathematics',
          decision: 'approve',
          note: '',
          digest: 'digest-1',
        }),
      );
    },
  },
  {
    routeId: 'review.signoff.create',
    run: async () => {
      const { app, content } = createTestApp({ subject: 'reviewer-a', overrides: { now: SAMPLE_NOW } });
      await seedBankItem(content, 'item-1', 'obj-1');
      await submitItemForReview(content, 'item-1', REVIEWER, fixedOptions('signoff-submit'));
      return app.fetch(
        requestJson('/api/signoff/obj-1/item-1', 'POST', VALID_TOKEN, {
          decision: 'approved',
          comment: 'Synthetic approval.',
        }),
      );
    },
  },
  {
    routeId: 'review.signoff.batch',
    run: async () => {
      const { app, content } = createTestApp({ subject: 'reviewer-a', overrides: { now: SAMPLE_NOW } });
      await seedBankItem(content, 'item-1', 'obj-1');
      await submitItemForReview(content, 'item-1', REVIEWER, fixedOptions('batch-submit'));
      return app.fetch(
        requestJson('/api/signoff-batch/obj-1', 'POST', VALID_TOKEN, { comment: 'Synthetic approval.' }),
      );
    },
  },
  {
    routeId: 'review.release.batch',
    run: async () => {
      const { app, content } = createTestApp({ subject: 'admin-a', overrides: { now: SAMPLE_NOW } });
      await seedApprovedItem(content);
      return app.fetch(requestJson('/api/release-batch', 'POST', VALID_TOKEN, { topicIds: ['obj-1'] }));
    },
  },
  {
    routeId: 'review.release.create',
    run: async () => {
      const { app, content } = createTestApp({ subject: 'admin-a', overrides: { now: SAMPLE_NOW } });
      await seedApprovedItem(content);
      return app.fetch(requestJson('/api/release/obj-1', 'POST', VALID_TOKEN));
    },
  },
  {
    routeId: 'review.withdraw.batch',
    run: async () => {
      const { app, content } = createTestApp({ subject: 'admin-a', overrides: { now: SAMPLE_NOW } });
      await seedApprovedItem(content);
      await releaseObjectives(content, ['obj-1'], ADMIN_ACTOR, fixedOptions('withdraw-release'));
      return app.fetch(
        requestJson('/api/withdraw-batch', 'POST', VALID_TOKEN, { topicIds: ['obj-1'], note: 'Synthetic reason.' }),
      );
    },
  },
  {
    routeId: 'review.withdraw.create',
    run: async () => {
      const { app, content } = createTestApp({ subject: 'admin-a', overrides: { now: SAMPLE_NOW } });
      await seedApprovedItem(content);
      await releaseObjectives(content, ['obj-1'], ADMIN_ACTOR, fixedOptions('withdraw-one-release'));
      return app.fetch(requestJson('/api/withdraw/obj-1', 'POST', VALID_TOKEN, { note: 'Synthetic reason.' }));
    },
  },
];

const WRITE_PATHS = [
  { method: 'POST', path: '/api/practice/answer', body: ANSWER_BODY },
  { method: 'POST', path: '/api/guardian/link', body: { code: 'ABC234' } },
  { method: 'POST', path: '/api/guardian/export', body: { learnerId: 'student-a' } },
  { method: 'POST', path: '/api/guardian/delete', body: { learnerId: 'student-a' } },
  { method: 'PATCH', path: '/api/admin/accounts/student-b', body: { role: 'guardian' } },
  { method: 'PATCH', path: '/api/admin/students/student-a/profile', body: { level: 5, pathway: 'standard' } },
  { method: 'POST', path: '/api/review/topic-1/question-1', body: {} },
  { method: 'POST', path: '/api/signoff/obj-1/item-1', body: {} },
  { method: 'POST', path: '/api/signoff-batch/obj-1', body: { comment: 'Synthetic approval.' } },
  { method: 'POST', path: '/api/release-batch', body: { topicIds: ['obj-1'] } },
  { method: 'POST', path: '/api/release/obj-1', body: {} },
  { method: 'POST', path: '/api/withdraw-batch', body: { topicIds: ['obj-1'], note: 'Synthetic reason.' } },
  { method: 'POST', path: '/api/withdraw/obj-1', body: { note: 'Synthetic reason.' } },
];

describe('api worker MEDHORA write routes', () => {
  for (const item of CASES) {
    it(`${item.routeId} reply matches samples/${item.routeId}.json`, async () => {
      const response = await item.run();
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('Cache-Control'), 'no-store');
      assertSameShape(await response.json(), loadReplySample(item.routeId));
    });
  }

  it('requires a sign-in on every MEDHORA write route', async () => {
    for (const item of WRITE_PATHS) {
      const { app } = createTestApp();
      const response = await app.fetch(requestJson(item.path, item.method, null, item.body));
      assert.equal(response.status, 401, `${item.method} ${item.path}`);
    }
  });

  it('refuses the wrong role on every write family', async () => {
    const studentLink = createTestApp({ subject: 'student-a' });
    assert.equal(
      (await studentLink.app.fetch(requestJson('/api/guardian/link', 'POST', VALID_TOKEN, { code: 'ABC234' }))).status,
      403,
    );

    const guardianAdmin = createTestApp({ subject: 'guardian-a' });
    assert.equal(
      (await guardianAdmin.app.fetch(
        requestJson('/api/admin/accounts/student-b', 'PATCH', VALID_TOKEN, { role: 'guardian' }),
      )).status,
      403,
    );

    const studentReview = createTestApp({ subject: 'student-a' });
    assert.equal(
      (await studentReview.app.fetch(
        requestJson('/api/signoff/obj-1/item-1', 'POST', VALID_TOKEN, { decision: 'approved', comment: 'Synthetic.' }),
      )).status,
      403,
    );

    const reviewerRelease = createTestApp({ subject: 'reviewer-a' });
    assert.equal(
      (await reviewerRelease.app.fetch(
        requestJson('/api/release-batch', 'POST', VALID_TOKEN, { topicIds: ['obj-1'] }),
      )).status,
      403,
    );

    const adminAnswer = createTestApp({ subject: 'admin-a' });
    assert.equal(
      (await adminAnswer.app.fetch(requestJson('/api/practice/answer', 'POST', VALID_TOKEN, ANSWER_BODY))).status,
      403,
    );
  });

  it('does not let one guardian export or delete another guardian child', async () => {
    const { app, guardian } = createTestApp({ subject: 'guardian-b' });
    await seedGuardianLink(guardian, 'guardian-a', 'student-a');
    const exported = await app.fetch(
      requestJson('/api/guardian/export', 'POST', VALID_TOKEN, { learnerId: 'student-a' }),
    );
    const deleted = await app.fetch(
      requestJson('/api/guardian/delete', 'POST', VALID_TOKEN, { learnerId: 'student-a' }),
    );
    assert.equal(exported.status, 403);
    assert.equal(deleted.status, 403);
    assert.equal((await guardian.getLearnerProfile('student-a'))?.learnerId, 'student-a');
  });

  it('refuses a practice answer without active practice consent', async () => {
    const noConsent = createTestApp({ subject: 'student-a', overrides: { now: SAMPLE_NOW } });
    await seedGuardianLink(noConsent.guardian, 'guardian-a', 'student-a');
    const blocked = await noConsent.app.fetch(
      requestJson('/api/practice/answer', 'POST', VALID_TOKEN, ANSWER_BODY),
    );
    assert.equal(blocked.status, 403);

    const withdrawn = createTestApp({ subject: 'student-a', overrides: { now: SAMPLE_NOW } });
    await seedPracticeConsent(withdrawn);
    await withdrawn.guardian.withdrawConsents('student-a', 'guardian-a', ['practice'], '2026-01-02T00:00:00.000Z');
    const afterWithdrawal = await withdrawn.app.fetch(
      requestJson('/api/practice/answer', 'POST', VALID_TOKEN, ANSWER_BODY),
    );
    assert.equal(afterWithdrawal.status, 403);
  });

  it('saves a repeated practice answer once and returns duplicate on the replay', async () => {
    const test = createTestApp({ subject: 'student-a', overrides: { now: SAMPLE_NOW } });
    await seedPracticeConsent(test);
    const first = await test.app.fetch(requestJson('/api/practice/answer', 'POST', VALID_TOKEN, ANSWER_BODY));
    const second = await test.app.fetch(requestJson('/api/practice/answer', 'POST', VALID_TOKEN, ANSWER_BODY));
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal((await first.json() as { duplicate: boolean }).duplicate, false);
    assert.equal((await second.json() as { duplicate: boolean }).duplicate, true);
    assert.equal((await test.practice.listAttemptsByLearner('student-a')).length, 1);
  });

  it('lets the legacy reviewer role sign off and keeps its role out of the content actor type', async () => {
    const { app, content } = createTestApp({ subject: 'reviewer-a', overrides: { now: SAMPLE_NOW } });
    await seedBankItem(content, 'item-1', 'obj-1');
    await submitItemForReview(content, 'item-1', REVIEWER, fixedOptions('reviewer-role-submit'));
    const response = await app.fetch(
      requestJson('/api/signoff/obj-1/item-1', 'POST', VALID_TOKEN, {
        decision: 'approved',
        comment: 'Synthetic approval.',
      }),
    );
    assert.equal(response.status, 200);
  });

  it('uses the write bucket for the new routes and returns 429 without details', async () => {
    const test = createTestApp({
      subject: 'student-a',
      overrides: { now: SAMPLE_NOW },
      rules: { write: { limit: 1, windowMs: 60_000 } },
    });
    await seedPracticeConsent(test);
    const first = await test.app.fetch(requestJson('/api/practice/answer', 'POST', VALID_TOKEN, ANSWER_BODY));
    const second = await test.app.fetch(
      requestJson('/api/practice/answer', 'POST', VALID_TOKEN, { ...ANSWER_BODY, attemptId: 'attempt-b' }),
    );
    assert.equal(first.status, 200);
    assert.equal(second.status, 429);
    const text = await second.text();
    assert.equal(text.includes('student-a'), false);
    assert.equal((await test.shared.listAudit(100)).filter((line) => line.action === 'api.request').length, 2);
  });

  it('writes one request audit line and no request body on an admin write', async () => {
    const { app, shared, admin } = createTestApp({ subject: 'admin-a', overrides: { now: SAMPLE_NOW } });
    const response = await app.fetch(
      requestJson('/api/admin/accounts/student-b', 'PATCH', VALID_TOKEN, {
        role: 'guardian',
        note: 'private note',
      }),
    );
    assert.equal(response.status, 200);
    const lines = await shared.listAudit(100);
    const adminLines = await admin.listAudit(100);
    assert.equal(lines.filter((line) => line.action === 'api.request').length, 1);
    assert.equal(adminLines.filter((line) => line.action === 'user.role_changed').length, 1);
    assert.equal(JSON.stringify([...lines, ...adminLines]).includes('private note'), false);
  });

  it('keeps guardian deletion audit lines free of child data', async () => {
    const test = createTestApp({ subject: 'guardian-a', overrides: { now: SAMPLE_NOW } });
    await seedExportRecords(test);
    const response = await test.app.fetch(
      requestJson('/api/guardian/delete', 'POST', VALID_TOKEN, { learnerId: 'student-a' }),
    );
    assert.equal(response.status, 200);
    const lines = await test.shared.listAudit(100);
    const deletion = lines.find((line) => line.action === 'guardian.data_deleted');
    assert.ok(deletion);
    assert.equal(JSON.stringify(deletion).includes('student-a'), false);
  });
});
