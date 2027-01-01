import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createTestApp,
  requestJson,
  SAMPLE_LEARNER_PROFILE,
  SAMPLE_NOW,
  seedGuardianLink,
  seedLearnerPractice,
  VALID_TOKEN,
} from './helpers';
import { assertSameShape, loadReplySample } from './replyShape';

const ADMIN_STUDENT = {
  uid: 'student-a',
  displayName: 'Sample Learner A',
  level: 4,
  pathway: null,
  attempts: 2,
  lastActive: '2026-01-06T10:00:00.000Z',
};

interface SampleCase {
  routeId: string;
  status: number;
  run: () => Promise<Response>;
}

function sampleCase(routeId: string, status: number, run: () => Promise<Response>): SampleCase {
  return { routeId, status, run };
}

const CASES: SampleCase[] = [
  sampleCase('health.get', 200, async () => {
    const { app } = createTestApp();
    return app.fetch(requestJson('/api/health', 'GET', null));
  }),
  sampleCase('auth.login', 501, async () => {
    const { app } = createTestApp();
    return app.fetch(requestJson('/api/auth/login', 'POST', null, {}));
  }),
  sampleCase('report.create', 201, async () => {
    const { app } = createTestApp({ subject: 'student-a' });
    return app.fetch(
      requestJson('/api/report', 'POST', VALID_TOKEN, {
        itemId: 'item-synthetic-1',
        reason: 'wrong_answer',
      }),
    );
  }),
  sampleCase('report.list', 200, async () => {
    const { app, content } = createTestApp({ subject: 'admin-a' });
    await content.putQuestionReportIfAbsent({
      id: 'synthetic-report-id',
      itemId: 'item-synthetic-1',
      objectiveId: null,
      reason: 'wrong_answer',
      status: 'open',
      at: '2026-01-01T00:00:00.000Z',
    });
    return app.fetch(requestJson('/api/report', 'GET', VALID_TOKEN));
  }),
  sampleCase('config.read', 200, async () => {
    const { app } = createTestApp({
      overrides: {
        publicConfig: {
          apiKey: 'test-public-placeholder-key',
          authDomain: 'sample.test',
          projectId: 'sample-project',
          appId: '1:000000000000:web:sample',
        },
      },
    });
    return app.fetch(requestJson('/api/config', 'GET', null));
  }),
  sampleCase('subjects.list', 200, async () => {
    const { app } = createTestApp();
    return app.fetch(requestJson('/api/subjects', 'GET', null));
  }),
  sampleCase('identity.me', 200, async () => {
    const { app } = createTestApp({ subject: 'admin-a' });
    return app.fetch(requestJson('/api/me', 'GET', VALID_TOKEN));
  }),
  sampleCase('identity.me.profile', 200, async () => {
    const { app, guardian } = createTestApp({ subject: 'student-a' });
    guardian.seedLearnerProfile(SAMPLE_LEARNER_PROFILE);
    return app.fetch(requestJson('/api/me/profile', 'GET', VALID_TOKEN));
  }),
  sampleCase('practice.sessions.create', 201, async () => {
    const { app } = createTestApp({ subject: 'student-a' });
    return app.fetch(
      requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, {
        kind: 'practice',
        objectiveId: 'obj-1',
      }),
    );
  }),
  sampleCase('practice.attempts.create', 200, async () => {
    const { app } = createTestApp({ subject: 'student-a' });
    const sessionResponse = await app.fetch(
      requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, {
        kind: 'practice',
        objectiveId: 'obj-1',
      }),
    );
    const sessionBody = await sessionResponse.json() as { session: { id: string } };
    return app.fetch(
      requestJson('/api/practice/attempts', 'POST', VALID_TOKEN, {
        attemptId: 'attempt-1',
        sessionId: sessionBody.session.id,
        objectiveId: 'obj-1',
        generatedItemId: 'gen-1',
        question: { text: 'What is 3 + 4?', answer: '7', format: 'numeric' },
        response: '7',
      }),
    );
  }),
  sampleCase('practice.summary.read', 200, async () => {
    const { app, guardian, practice } = createTestApp({
      subject: 'student-a',
      overrides: { now: SAMPLE_NOW },
    });
    guardian.seedLearnerProfile(SAMPLE_LEARNER_PROFILE);
    await seedLearnerPractice(practice);
    return app.fetch(requestJson('/api/me/summary', 'GET', VALID_TOKEN));
  }),
  sampleCase('guardian.children.list', 200, async () => {
    const { app, guardian } = createTestApp({ subject: 'guardian-a' });
    await seedGuardianLink(guardian, 'guardian-a', 'student-a');
    return app.fetch(requestJson('/api/guardian/children', 'GET', VALID_TOKEN));
  }),
  sampleCase('guardian.consent.change', 200, async () => {
    const { app, guardian } = createTestApp({ subject: 'guardian-a' });
    await seedGuardianLink(guardian, 'guardian-a', 'student-a');
    return app.fetch(
      requestJson('/api/guardian/consent', 'POST', VALID_TOKEN, {
        learnerId: 'student-a',
        scope: 'practice',
        granted: true,
      }),
    );
  }),
  sampleCase('content.pending.get', 501, async () => {
    const { app } = createTestApp();
    return app.fetch(requestJson('/api/content/curriculum', 'GET', null));
  }),
  sampleCase('content.pending.post', 501, async () => {
    const { app } = createTestApp();
    return app.fetch(requestJson('/api/content/items', 'POST', null, {}));
  }),
  sampleCase('learning.pending.get', 501, async () => {
    const { app } = createTestApp();
    return app.fetch(requestJson('/api/learning/next', 'GET', null));
  }),
  sampleCase('learning.pending.post', 501, async () => {
    const { app } = createTestApp();
    return app.fetch(requestJson('/api/learning/mastery', 'POST', null, {}));
  }),
  sampleCase('admin.summary.read', 200, async () => {
    const { app, adminReads } = createTestApp({ subject: 'admin-a' });
    adminReads.setSummary({
      students: 2,
      attempts: 5,
      correct: 3,
      incorrect: 2,
      activeDaysLast7: 2,
      objectivesPractised: 2,
      curriculumObjectives: 3,
    });
    return app.fetch(requestJson('/api/admin/summary', 'GET', VALID_TOKEN));
  }),
  sampleCase('admin.students.list', 200, async () => {
    const { app, adminReads } = createTestApp({ subject: 'admin-a' });
    adminReads.seedStudent({ ...ADMIN_STUDENT });
    return app.fetch(requestJson('/api/admin/students', 'GET', VALID_TOKEN));
  }),
  sampleCase('admin.students.read', 200, async () => {
    const { app, guardian, practice, adminReads } = createTestApp({
      subject: 'admin-a',
      overrides: { now: SAMPLE_NOW },
    });
    guardian.seedLearnerProfile(SAMPLE_LEARNER_PROFILE);
    await seedLearnerPractice(practice);
    adminReads.seedStudent({ ...ADMIN_STUDENT });
    return app.fetch(requestJson('/api/admin/students/student-a', 'GET', VALID_TOKEN));
  }),
  sampleCase('admin.pending.post', 501, async () => {
    const { app } = createTestApp();
    return app.fetch(requestJson('/api/admin/students', 'POST', null, {}));
  }),
  sampleCase('admin.pending.put', 501, async () => {
    const { app } = createTestApp();
    return app.fetch(requestJson('/api/admin/students/student-a', 'PUT', null, {}));
  }),
  sampleCase('admin.pending.patch', 501, async () => {
    const { app } = createTestApp();
    return app.fetch(requestJson('/api/admin/students/student-a/profile', 'PATCH', null, {}));
  }),
  sampleCase('admin.pending.delete', 501, async () => {
    const { app } = createTestApp();
    return app.fetch(requestJson('/api/admin/students/student-a', 'DELETE', null));
  }),
];

describe('api worker route reply samples', () => {
  for (const item of CASES) {
    it(`${item.routeId} reply matches samples/${item.routeId}.json`, async () => {
      const response = await item.run();
      assert.equal(response.status, item.status);
      assert.equal(response.headers.get('Cache-Control'), 'no-store');
      const body = await response.json();
      assertSameShape(body, loadReplySample(item.routeId));
    });
  }
});
