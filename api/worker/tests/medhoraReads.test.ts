import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createTestApp,
  requestJson,
  SAMPLE_LEARNER_PROFILE,
  SAMPLE_NOW,
  seedLearnerPractice,
  VALID_TOKEN,
} from './helpers';
import {
  assertSameShape,
  RECORDED_ADMIN_STUDENT_DETAIL,
  RECORDED_ADMIN_STUDENTS,
  RECORDED_ADMIN_SUMMARY,
  RECORDED_CONFIG_OFF,
  RECORDED_CONFIG_ON,
  RECORDED_PROFILE,
  RECORDED_SUBJECTS,
  RECORDED_SUMMARY,
} from './readSamples';

const ADMIN_STUDENT = {
  uid: 'student-a',
  displayName: 'Sample Learner A',
  level: 4,
  pathway: null,
  attempts: 2,
  lastActive: '2026-01-06T10:00:00.000Z',
};

describe('api worker MEDHORA read routes', () => {
  it('GET /api/me/profile returns the profile in the MEDHORA shape', async () => {
    const { app, guardian } = createTestApp({ subject: 'student-a' });
    guardian.seedLearnerProfile(SAMPLE_LEARNER_PROFILE);
    const response = await app.fetch(requestJson('/api/me/profile', 'GET', VALID_TOKEN));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const body = await response.json();
    assertSameShape(body, RECORDED_PROFILE);
    assert.deepEqual(body, RECORDED_PROFILE);
  });

  it('GET /api/me/profile returns a null profile when none is saved', async () => {
    const { app } = createTestApp({ subject: 'student-a' });
    const response = await app.fetch(requestJson('/api/me/profile', 'GET', VALID_TOKEN));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { profile: null });
  });

  it('GET /api/me/summary returns the student summary in the MEDHORA shape', async () => {
    const { app, guardian, practice } = createTestApp({
      subject: 'student-a',
      overrides: { now: SAMPLE_NOW },
    });
    guardian.seedLearnerProfile(SAMPLE_LEARNER_PROFILE);
    await seedLearnerPractice(practice);
    const response = await app.fetch(requestJson('/api/me/summary', 'GET', VALID_TOKEN));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const body = await response.json();
    assertSameShape(body, RECORDED_SUMMARY);
    assert.deepEqual(body, RECORDED_SUMMARY);
  });

  it('GET /api/me/summary returns 403 without a student practice profile', async () => {
    const { app } = createTestApp({ subject: 'guardian-a' });
    const response = await app.fetch(requestJson('/api/me/summary', 'GET', VALID_TOKEN));
    assert.equal(response.status, 403);
    const body = await response.json() as { error: string; message: string };
    assert.equal(body.error, 'forbidden');
    assert.equal(body.message, 'A student practice profile is required to view this summary.');
  });

  it('GET /api/admin/summary returns admin counts in the MEDHORA shape', async () => {
    const { app, adminReads } = createTestApp({ subject: 'admin-a' });
    adminReads.setSummary({ ...RECORDED_ADMIN_SUMMARY });
    const response = await app.fetch(requestJson('/api/admin/summary', 'GET', VALID_TOKEN));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const body = await response.json();
    assertSameShape(body, RECORDED_ADMIN_SUMMARY);
    assert.deepEqual(body, RECORDED_ADMIN_SUMMARY);
    const denied = createTestApp({ subject: 'student-a' });
    const forbidden = await denied.app.fetch(requestJson('/api/admin/summary', 'GET', VALID_TOKEN));
    assert.equal(forbidden.status, 403);
  });

  it('GET /api/admin/students lists students in the MEDHORA shape and filters by search', async () => {
    const { app, adminReads } = createTestApp({ subject: 'admin-a' });
    adminReads.seedStudent({ ...ADMIN_STUDENT });
    const response = await app.fetch(requestJson('/api/admin/students?search=Sample', 'GET', VALID_TOKEN));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const body = await response.json();
    assertSameShape(body, RECORDED_ADMIN_STUDENTS);
    assert.deepEqual(body, RECORDED_ADMIN_STUDENTS);
    const empty = await app.fetch(requestJson('/api/admin/students?search=nobody', 'GET', VALID_TOKEN));
    assert.deepEqual(await empty.json(), { students: [] });
  });

  it('GET /api/admin/students/:uid returns the student detail in the MEDHORA shape', async () => {
    const { app, guardian, practice, adminReads, shared } = createTestApp({
      subject: 'admin-a',
      overrides: { now: SAMPLE_NOW },
    });
    guardian.seedLearnerProfile(SAMPLE_LEARNER_PROFILE);
    await seedLearnerPractice(practice);
    adminReads.seedStudent({ ...ADMIN_STUDENT });
    const response = await app.fetch(requestJson('/api/admin/students/student-a', 'GET', VALID_TOKEN));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const body = await response.json();
    assertSameShape(body, RECORDED_ADMIN_STUDENT_DETAIL);
    assert.deepEqual(body, RECORDED_ADMIN_STUDENT_DETAIL);
    const audit = await shared.listAudit(100);
    assert.equal(audit.length, 1);
    assert.equal(audit[0]?.target, 'admin.students.read');
    const missing = await app.fetch(requestJson('/api/admin/students/student-x', 'GET', VALID_TOKEN));
    assert.equal(missing.status, 404);
  });

  it('GET /api/config returns the public Firebase web config in the MEDHORA shape', async () => {
    const configured = createTestApp({
      overrides: {
        publicConfig: { ...RECORDED_CONFIG_ON.firebase },
      },
    });
    const on = await configured.app.fetch(requestJson('/api/config', 'GET', null));
    assert.equal(on.status, 200);
    assert.equal(on.headers.get('Cache-Control'), 'no-store');
    const onBody = await on.json();
    assertSameShape(onBody, RECORDED_CONFIG_ON);
    assert.deepEqual(onBody, RECORDED_CONFIG_ON);
    const unconfigured = createTestApp();
    const off = await unconfigured.app.fetch(requestJson('/api/config', 'GET', null));
    assert.equal(off.status, 200);
    assert.deepEqual(await off.json(), RECORDED_CONFIG_OFF);
  });

  it('GET /api/admin/audit returns role, link and release changes with actor and time', async () => {
    const { app, shared } = createTestApp({ subject: 'admin-a' });
    await shared.appendAudit({ id: 'audit-1', actor: 'admin-a', action: 'api.request', target: 'admin.summary.read', at: '2026-12-31T10:00:00.000Z' });
    await shared.appendAudit({ id: 'audit-2', actor: 'admin-a', action: 'user.role_changed', target: 'user-a', at: '2026-12-31T10:01:00.000Z' });
    await shared.appendAudit({ id: 'audit-3', actor: 'guardian-a', action: 'guardian.link_created', target: 'child-a', at: '2026-12-31T10:02:00.000Z' });
    await shared.appendAudit({ id: 'audit-4', actor: 'admin-a', action: 'release', target: 'topic-a', at: '2026-12-31T10:03:00.000Z' });

    const response = await app.fetch(requestJson('/api/admin/audit', 'GET', VALID_TOKEN));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.deepEqual(await response.json(), {
      changes: [
        { id: 'audit-4', family: 'release', action: 'release', actor: 'admin-a', target: 'topic-a', at: '2026-12-31T10:03:00.000Z' },
        { id: 'audit-3', family: 'link', action: 'guardian.link_created', actor: 'guardian-a', target: 'child-a', at: '2026-12-31T10:02:00.000Z' },
        { id: 'audit-2', family: 'role', action: 'user.role_changed', actor: 'admin-a', target: 'user-a', at: '2026-12-31T10:01:00.000Z' },
      ],
    });
  });

  it('GET /api/admin/audit filters by family and limit', async () => {
    const { app, shared } = createTestApp({ subject: 'admin-a' });
    await shared.appendAudit({ id: 'audit-1', actor: 'admin-a', action: 'user.role_changed', target: 'user-a', at: '2026-12-31T10:01:00.000Z' });
    await shared.appendAudit({ id: 'audit-2', actor: 'admin-a', action: 'withdraw', target: 'topic-a', at: '2026-12-31T10:02:00.000Z' });

    const roles = await app.fetch(requestJson('/api/admin/audit?family=role', 'GET', VALID_TOKEN));
    assert.equal(roles.status, 200);
    assert.deepEqual((await roles.json()).changes.map((change: { id: string }) => change.id), ['audit-1']);

    const reports = await app.fetch(requestJson('/api/admin/audit?family=report', 'GET', VALID_TOKEN));
    assert.deepEqual(await reports.json(), { changes: [] });

    const limited = await app.fetch(requestJson('/api/admin/audit?limit=1', 'GET', VALID_TOKEN));
    assert.deepEqual((await limited.json()).changes.map((change: { id: string }) => change.id), ['audit-2']);
  });

  it('GET /api/admin/audit refuses a non-admin and bad options', async () => {
    const { app } = createTestApp({ subject: 'student-a' });
    const refused = await app.fetch(requestJson('/api/admin/audit', 'GET', VALID_TOKEN));
    assert.equal(refused.status, 403);

    const admin = createTestApp({ subject: 'admin-a' }).app;
    const badFamily = await admin.fetch(requestJson('/api/admin/audit?family=everything', 'GET', VALID_TOKEN));
    assert.equal(badFamily.status, 400);
    const badLimit = await admin.fetch(requestJson('/api/admin/audit?limit=500', 'GET', VALID_TOKEN));
    assert.equal(badLimit.status, 400);
  });

  it('GET /api/subjects returns the curriculum subject list in the MEDHORA shape', async () => {
    const { app } = createTestApp();
    const response = await app.fetch(requestJson('/api/subjects', 'GET', null));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const body = await response.json();
    assertSameShape(body, RECORDED_SUBJECTS);
    assert.deepEqual(body, RECORDED_SUBJECTS);
  });
});
