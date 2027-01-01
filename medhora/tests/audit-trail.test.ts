// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import type { Client } from '@libsql/client/web';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';
import { auditStatement, listAuditTrail, recordAudit } from '../worker/auditTrail';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const AT = String.fromCharCode(64);
const adminEmail = 'audit-admin' + AT + 'example.invalid';
const learnerEmail = 'audit-learner' + AT + 'example.invalid';
const learnerUid = 'learner-audit-1';
const guardianUid = 'guardian-audit-1';
const adminUid = 'admin-audit-1';

let dir: string;
let raw: Client;
let worker: ReturnType<typeof createWorker>;

function token(uid: string, email: string) {
  const payload = Buffer.from(JSON.stringify({ sub: uid, email, email_verified: true })).toString('base64url');
  return 'e30.' + payload + '.synthetic';
}

function uidFromToken(value: string) {
  return String((JSON.parse(Buffer.from(value.split('.')[1]!, 'base64url').toString()) as { sub: string }).sub);
}

function request(path: string, bearer: string | null, body?: unknown) {
  const headers: Record<string, string> = {};
  if (bearer) headers.Authorization = 'Bearer ' + bearer;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return new Request('https://medhora.test' + path, {
    method: body !== undefined ? 'POST' : 'GET',
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

async function call(path: string, bearer: string | null, body?: unknown) {
  const response = await worker.fetch(request(path, bearer, body), {
    ENVIRONMENT: 'test',
    FIREBASE_PROJECT_ID: 'medhora-test-project',
    TURSO_DATABASE_URL: 'libsql://test.example',
  });
  return { status: response.status, data: await response.json() as Record<string, any> };
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-audit-'));
  raw = createClient({ url: 'file:' + join(dir, 'audit.db') });
  for (const file of ['0001_users_and_profiles.sql', '0005_medhora_profiles.sql', '0006_guardian.sql', '0009_content_review_release.sql', '0014_audit_trail.sql']) {
    await raw.executeMultiple(readFileSync(join(process.cwd(), 'migrations', file), 'utf8'));
  }
  const shim = {
    execute: (input: Parameters<Client['execute']>[0]) => raw.execute(input),
    batch: (statements: Parameters<Client['batch']>[0], mode?: Parameters<Client['batch']>[1]) => raw.batch(statements, mode),
    close: () => {},
  };
  vi.mocked(getDb).mockReturnValue(shim as unknown as ReturnType<typeof getDb>);
  worker = createWorker(async (value) => uidFromToken(value));
});

afterAll(() => {
  raw.close();
  rmSync(dir, { recursive: true, force: true });
});

beforeEach(async () => {
  for (const table of ['audit_trail', 'release_audit', 'topics', 'users', 'medhora_profiles', 'enrollment_requests', 'guardian_links']) {
    await raw.execute({ sql: `DELETE FROM ${table}`, args: [] });
  }
  await raw.execute({ sql: "INSERT INTO users(uid, role, enabled) VALUES (?, 'admin', 1)", args: [adminUid] });
  await raw.execute({ sql: "INSERT INTO users(uid, role, enabled) VALUES (?, 'guardian', 1)", args: [guardianUid] });
  await raw.execute({ sql: "INSERT INTO users(uid, role, enabled) VALUES (?, 'student', 1)", args: [learnerUid] });
  await raw.execute({
    sql: "INSERT INTO medhora_profiles(uid, persona, full_name, age, primary_level, maths_pathway) VALUES (?, 'teacher', ?, 40, 6, 'standard')",
    args: [adminUid, 'Sample Admin'],
  });
});

describe('audit trail', () => {
  it('records an approved role change with the acting admin and the time', async () => {
    await raw.execute({ sql: "INSERT INTO enrollment_requests(uid, email, status, created_at) VALUES (?, ?, 'pending', datetime('now'))", args: [learnerUid, learnerEmail] });

    const decided = await call('/api/enrollments/' + learnerUid, token(adminUid, adminEmail), { decision: 'approve', role: 'student' });
    expect(decided.status).toBe(200);

    const page = await call('/api/admin/audit?kind=role', token(adminUid, adminEmail));
    expect(page.status).toBe(200);
    expect(page.data.entries).toHaveLength(1);
    expect(page.data.entries[0]).toMatchObject({
      kind: 'role',
      action: 'role.approved',
      actorUid: adminUid,
      actorName: 'Sample Admin',
      subjectId: learnerUid,
      details: { role: 'student', status: 'approved' },
    });
    expect(typeof page.data.entries[0].at).toBe('string');
    expect(Number.isNaN(Date.parse(page.data.entries[0].at))).toBe(false);
  });

  it('records a denied role change as its own action', async () => {
    await raw.execute({ sql: "INSERT INTO enrollment_requests(uid, email, status, created_at) VALUES (?, ?, 'pending', datetime('now'))", args: [learnerUid, learnerEmail] });
    await call('/api/enrollments/' + learnerUid, token(adminUid, adminEmail), { decision: 'deny', role: 'student' });

    const page = await call('/api/admin/audit', token(adminUid, adminEmail));
    expect(page.data.entries[0]).toMatchObject({ action: 'role.denied', details: { role: 'student', status: 'denied' } });
  });

  it('keeps a refused enrollment decision out of the history', async () => {
    await raw.execute({ sql: "INSERT INTO enrollment_requests(uid, email, status, created_at) VALUES (?, ?, 'pending', datetime('now'))", args: [learnerUid, learnerEmail] });
    expect((await call('/api/enrollments/' + learnerUid, token(adminUid, adminEmail), { decision: 'approve', role: 'admin' })).status).toBe(400);
    expect((await call('/api/admin/audit', token(adminUid, adminEmail))).data.entries).toHaveLength(0);
  });

  it('records a guardian link change without naming the child', async () => {
    const linkId = 'link-audit-1';
    await raw.execute({
      sql: "INSERT INTO guardian_links(id, guardian_user_id, learner_id, link_code, status) VALUES (?, NULL, ?, 'SYNTH1', 'pending')",
      args: [linkId, learnerUid],
    });

    const linked = await call('/api/guardian/link', token(guardianUid, 'guardian' + AT + 'example.invalid'), { code: 'SYNTH1' });
    expect(linked.status).toBe(200);

    const page = await call('/api/admin/audit?kind=link', token(adminUid, adminEmail));
    expect(page.data.entries).toHaveLength(1);
    const entry = page.data.entries[0];
    expect(entry).toMatchObject({ kind: 'link', action: 'link.created', actorUid: guardianUid, subjectId: linkId });
    // The child's account id must not appear anywhere in the history row.
    expect(JSON.stringify(entry)).not.toContain(learnerUid);
  });

  it('shows a release from the existing release ledger with the objective as its reference', async () => {
    await raw.execute({
      sql: "INSERT INTO topics(id, objective_id, digest, objective_json, question_count) VALUES ('topic-1', 'P6-ALG-01', 'digest-1', '{}', 3)",
      args: [],
    });
    await raw.execute({
      sql: `INSERT INTO release_audit(id, batch_id, action, topic_id, digest, actor_uid, acted_at, details_json)
            VALUES ('release-1', 'batch-1', 'withdraw', 'topic-1', 'digest-1', ?, '2027-01-01T10:00:00.000Z', '{}')`,
      args: [adminUid],
    });

    const page = await call('/api/admin/audit?kind=release', token(adminUid, adminEmail));
    expect(page.data.entries[0]).toMatchObject({
      kind: 'release',
      action: 'release.withdrawn',
      actorName: 'Sample Admin',
      subjectId: 'topic-1',
      subjectLabel: 'P6-ALG-01',
    });
  });

  it('keeps the newest change first and pages backwards with a cursor', async () => {
    for (const [index, action] of ['role.one', 'role.two', 'role.three'].entries()) {
      await recordAudit(raw, {
        kind: 'role',
        action,
        actorUid: adminUid,
        subjectId: 'subject-' + index,
        at: `2027-01-0${index + 1}T09:00:00.000Z`,
      });
    }

    const firstPage = await listAuditTrail(raw, { limit: 2 });
    expect(firstPage.entries.map((entry) => entry.action)).toEqual(['role.three', 'role.two']);
    expect(firstPage.nextBefore).toBe('2027-01-02T09:00:00.000Z');

    const secondPage = await listAuditTrail(raw, { limit: 2, before: firstPage.nextBefore });
    expect(secondPage.entries.map((entry) => entry.action)).toEqual(['role.one']);
    expect(secondPage.nextBefore).toBeNull();
  });

  it('keeps report changes in the same history, ready for the reporter to write them', async () => {
    await recordAudit(raw, { kind: 'report', action: 'report.dismissed', actorUid: adminUid, subjectId: 'question-1', details: { questionId: 'question-1' } });

    const page = await listAuditTrail(raw, { kind: 'report' });
    expect(page.entries).toHaveLength(1);
    expect(page.entries[0]).toMatchObject({ kind: 'report', action: 'report.dismissed', details: { questionId: 'question-1' } });
  });

  it('drops a detail value that looks like personal data', async () => {
    await recordAudit(raw, {
      kind: 'role',
      action: 'role.approved',
      actorUid: adminUid,
      subjectId: 'subject-1',
      details: { reason: learnerEmail, count: 123456789, status: 'active' },
    });

    const page = await listAuditTrail(raw, {});
    expect(page.entries[0]?.details).toEqual({ status: 'active' });
  });

  it('refuses a reference that looks like an email address', () => {
    expect(() => auditStatement({ kind: 'role', action: 'role.approved', actorUid: learnerEmail })).toThrow();
    expect(() => auditStatement({ kind: 'role', action: 'role.approved', actorUid: adminUid, subjectId: learnerEmail })).toThrow();
    expect(() => auditStatement({ kind: 'role', action: 'Approved', actorUid: adminUid })).toThrow();
  });

  it('refuses a query with an unknown kind or a broken cursor', async () => {
    expect((await call('/api/admin/audit?kind=child', token(adminUid, adminEmail))).status).toBe(400);
    expect((await call('/api/admin/audit?before=yesterday', token(adminUid, adminEmail))).status).toBe(400);
  });

  it('keeps the history for administrators only', async () => {
    expect((await call('/api/admin/audit', null)).status).toBe(401);
    expect((await call('/api/admin/audit', token(learnerUid, learnerEmail))).status).toBe(403);
    expect((await call('/api/admin/audit', token(guardianUid, 'guardian' + AT + 'example.invalid'))).status).toBe(403);
  });

  it('answers an empty history rather than failing on a quiet database', async () => {
    const page = await call('/api/admin/audit', token(adminUid, adminEmail));
    expect(page.status).toBe(200);
    expect(page.data).toEqual({ entries: [], nextBefore: null });
  });
});
