import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyAuditAction, readAuditTrail, readAuditView } from '../auditView';
import type { MemoryAdminSeed } from '../memory';
import { releaseTopics } from '../releases';
import { recordReviewDecision } from '../reviewDecision';
import { setUserEnabled } from '../users';
import {
  adminOne,
  approveEveryDimension,
  guardian,
  makeOptions,
  makeStore,
  reviewer,
  student,
  unknownRole,
} from './helpers';

test('audit view returns newest lines first and keeps only four safe fields', async () => {
  const rawLines = [
    {
      id: 'audit-1',
      actor: 'admin-1',
      action: 'release',
      target: 'topic-a',
      at: '2026-12-31T10:00:00.000Z',
      answer: 'secret-answer-999',
      learnerName: 'Synthetic Name Sentinel',
      email: 'sentinel@example.test',
      age: 99,
      learnerData: { draftResponse: 'secret-response-777' },
    },
    {
      id: 'audit-2',
      actor: 'admin-2',
      action: 'user.enabled',
      target: 'synthetic-student-1',
      at: '2026-12-31T10:05:00.000Z',
    },
    {
      id: 'audit-3',
      actor: 'admin-1',
      action: 'Bad Action!',
      target: 'topic-a',
      at: '2026-12-31T10:10:00.000Z',
    },
  ];
  const store = makeStore({ audit: rawLines as unknown as MemoryAdminSeed['audit'] });
  const result = await readAuditView(store, adminOne);
  assert.equal(result.status, 200);
  assert.deepEqual(result.lines?.map((line) => line.id), ['audit-2', 'audit-1']);
  for (const line of result.lines ?? []) {
    assert.deepEqual(Object.keys(line).sort(), ['action', 'actor', 'at', 'id', 'target']);
  }
  const serialized = JSON.stringify(result.lines);
  for (const forbidden of [
    'secret-answer-999',
    'Synthetic Name Sentinel',
    'sentinel@example.test',
    'secret-response-777',
  ]) {
    assert.equal(serialized.includes(forbidden), false);
  }
  assert.equal(serialized.includes('"age"'), false);
  assert.equal(serialized.includes('learnerData'), false);
});

test('audit view respects the limit and validates it', async () => {
  const store = makeStore({
    audit: [
      { id: 'audit-1', actor: 'admin-1', action: 'release', target: 'topic-a', at: '2026-12-31T10:00:00.000Z' },
      { id: 'audit-2', actor: 'admin-1', action: 'withdraw', target: 'topic-a', at: '2026-12-31T10:05:00.000Z' },
      { id: 'audit-3', actor: 'admin-1', action: 'user.enabled', target: 'synthetic-student-1', at: '2026-12-31T10:10:00.000Z' },
    ],
  });
  const limited = await readAuditView(store, adminOne, { limit: 2 });
  assert.deepEqual(limited.lines?.map((line) => line.id), ['audit-3', 'audit-2']);
  assert.equal((await readAuditView(store, adminOne, { limit: 0 })).status, 400);
  assert.equal((await readAuditView(store, adminOne, { limit: 201 })).status, 400);
  assert.equal((await readAuditView(store, adminOne, { limit: 1.5 })).status, 400);
});

test('audit view is admin-only', async () => {
  const store = makeStore();
  for (const actor of [student, guardian, reviewer, unknownRole]) {
    const result = await readAuditView(store, actor);
    assert.equal(result.status, 403);
    assert.equal(result.error, 'Administrator access required.');
  }
});

test('audit lines written by user, review and release actions hold no sensitive data', async () => {
  const store = makeStore();
  await setUserEnabled(
    store,
    adminOne,
    { userId: 'student-2', enabled: true },
    makeOptions('2026-12-31T10:00:00.000Z'),
  );
  await recordReviewDecision(
    store,
    adminOne,
    {
      topicId: 'topic-a', itemId: 'question-a', dimension: 'curriculum',
      decision: 'approve', note: 'Synthetic private approval comment.', digest: 'v1',
    },
    makeOptions('2026-12-31T10:01:00.000Z'),
  );
  await approveEveryDimension(store, 'topic-a', 'question-a', 'v1');
  await releaseTopics(store, ['topic-a'], adminOne, makeOptions('2026-12-31T10:02:00.000Z'));

  const result = await readAuditView(store, adminOne, { limit: 20 });
  assert.equal(result.status, 200);
  const serialized = JSON.stringify(result.lines);
  assert.equal(serialized.includes('Synthetic private approval comment.'), false);
  assert.equal(serialized.includes('42'), false);
  assert.equal(serialized.includes('Synthetic topic'), false);
  assert.equal(serialized.includes('Synthetic:'), false);
  for (const line of result.lines ?? []) {
    assert.deepEqual(Object.keys(line).sort(), ['action', 'actor', 'at', 'id', 'target']);
    assert.equal(line.action === 'release', line.target === 'topic-a');
  }
  assert.ok(result.lines?.some((line) => line.action === 'review.decision'));
  assert.ok(result.lines?.some((line) => line.action === 'release'));
});

test('the change history keeps only role, link, release and report changes', async () => {
  const store = makeStore({
    audit: [
      { id: 'audit-1', actor: 'admin-1', action: 'api.request', target: 'admin.summary.read', at: '2026-12-31T10:00:00.000Z' },
      { id: 'audit-2', actor: 'admin-1', action: 'user.role_changed', target: 'user-a', at: '2026-12-31T10:01:00.000Z' },
      { id: 'audit-3', actor: 'guardian-1', action: 'guardian.link_created', target: 'child-a', at: '2026-12-31T10:02:00.000Z' },
      { id: 'audit-4', actor: 'admin-1', action: 'release', target: 'topic-a', at: '2026-12-31T10:03:00.000Z' },
      { id: 'audit-5', actor: 'reviewer-1', action: 'review.decision', target: 'item-a', at: '2026-12-31T10:04:00.000Z' },
    ] as unknown as MemoryAdminSeed['audit'],
  });

  const trail = await readAuditTrail(store, adminOne);
  assert.equal(trail.status, 200);
  assert.deepEqual(trail.changes?.map((change) => change.id), ['audit-4', 'audit-3', 'audit-2']);
  assert.deepEqual(trail.changes?.map((change) => change.family), ['release', 'link', 'role']);
  assert.deepEqual(trail.changes?.[0], {
    id: 'audit-4', family: 'release', action: 'release', actor: 'admin-1', target: 'topic-a', at: '2026-12-31T10:03:00.000Z',
  });
  for (const change of trail.changes ?? []) {
    assert.deepEqual(Object.keys(change).sort(), ['action', 'actor', 'at', 'family', 'id', 'target']);
  }
});

test('the change history filters by family and honours the limit', async () => {
  const store = makeStore({
    audit: [
      { id: 'audit-1', actor: 'admin-1', action: 'user.role_changed', target: 'user-a', at: '2026-12-31T10:01:00.000Z' },
      { id: 'audit-2', actor: 'guardian-1', action: 'guardian.consent_withdrawn', target: 'child-a', at: '2026-12-31T10:02:00.000Z' },
      { id: 'audit-3', actor: 'admin-1', action: 'withdraw', target: 'topic-a', at: '2026-12-31T10:03:00.000Z' },
    ] as unknown as MemoryAdminSeed['audit'],
  });

  assert.deepEqual((await readAuditTrail(store, adminOne, { family: 'role' })).changes?.map((c) => c.id), ['audit-1']);
  assert.deepEqual((await readAuditTrail(store, adminOne, { family: 'link' })).changes?.map((c) => c.id), ['audit-2']);
  assert.deepEqual((await readAuditTrail(store, adminOne, { family: 'release' })).changes?.map((c) => c.id), ['audit-3']);
  assert.deepEqual((await readAuditTrail(store, adminOne, { family: 'report' })).changes, []);
  assert.deepEqual((await readAuditTrail(store, adminOne, { family: 'all', limit: 1 })).changes?.map((c) => c.id), ['audit-3']);
});

test('the change history refuses a non-admin and bad options', async () => {
  const store = makeStore();
  assert.equal((await readAuditTrail(store, student)).status, 403);
  assert.equal((await readAuditTrail(store, guardian)).status, 403);
  assert.equal((await readAuditTrail(store, unknownRole)).status, 403);
  assert.equal((await readAuditTrail(store, null)).status, 403);
  assert.equal((await readAuditTrail(store, adminOne, { limit: 0 })).status, 400);
  assert.equal((await readAuditTrail(store, adminOne, { limit: 201 })).status, 400);
  assert.equal((await readAuditTrail(store, adminOne, { limit: 1.5 })).status, 400);
  assert.equal((await readAuditTrail(store, adminOne, { family: 'everything' as never })).status, 400);
});

test('action codes map to one change family each', () => {
  assert.equal(classifyAuditAction('user.role_changed'), 'role');
  assert.equal(classifyAuditAction('user.enabled_changed'), 'role');
  assert.equal(classifyAuditAction('guardian.link_created'), 'link');
  assert.equal(classifyAuditAction('guardian.consent_withdrawn'), 'link');
  assert.equal(classifyAuditAction('release'), 'release');
  assert.equal(classifyAuditAction('withdraw'), 'release');
  assert.equal(classifyAuditAction('publish'), 'release');
  assert.equal(classifyAuditAction('report.flagged'), 'report');
  assert.equal(classifyAuditAction('api.request'), null);
  assert.equal(classifyAuditAction('review.decision'), null);
});
