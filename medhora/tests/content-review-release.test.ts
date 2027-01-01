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
import {
  evaluateTopicReleaseGate, getReviewQueue, listTopicReleaseGates,
} from '../worker/reviewRelease';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

let dir: string;
let raw: Client;
let dbShim: { execute: Client['execute']; batch: Client['batch']; close: () => void };
let worker: ReturnType<typeof createWorker>;
let seq = 0;

async function applyMigrations() {
  for (const file of ['0001_users_and_profiles.sql', '0009_content_review_release.sql']) {
    const sql = readFileSync(join(process.cwd(), 'migrations', file), 'utf8');
    await raw.executeMultiple(sql);
  }
}

async function seedUser(uid: string, role: string, enabled = 1) {
  await raw.execute({ sql: 'INSERT INTO users(uid,role,enabled) VALUES(?,?,?)', args: [uid, role, enabled] });
}

async function seedTopic(id: string, digest = 'v1', questionCount = 1) {
  await raw.execute({
    sql: `INSERT INTO topics(id,objective_id,digest,objective_json,question_count)
      VALUES(?,?,?,?,?)`,
    args: [id, 'objective-' + id, digest, JSON.stringify({ title: 'Synthetic topic ' + id, pathway: 'P6 Standard' }), questionCount],
  });
}

async function seedQuestion(
  topicId: string,
  id: string,
  ordinal: number,
  options: { publicationStatus?: string; digest?: string; valid?: number; publicJsonOverride?: string } = {},
) {
  const publicJson = options.publicJsonOverride ?? JSON.stringify({
    questionId: id,
    stem: 'Synthetic question ' + id,
    optionsPublic: [],
    hintsSafe: {},
    format: 'numeric',
    publicationStatus: options.publicationStatus ?? 'published',
    quarantineStatus: 'none',
    requiresHumanReview: false,
    isActive: true,
  });
  const privateJson = JSON.stringify({
    evaluator: {
      evaluatorId: 'synthetic_eval_' + id,
      evaluatorVersion: '1.0.0',
      evaluatorType: 'deterministic_numeric',
      canonicalAnswer: '42',
      allowEquivalentForms: true,
    },
    explanation: 'Synthetic explanation.',
  });
  const reviewJson = JSON.stringify({
    prompt: 'Synthetic prompt ' + id,
    answer: '42',
    options: [],
    hintLadder: { L0: 'Synthetic hint' },
    workedSolution: 'Synthetic worked solution.',
  });
  await raw.execute({
    sql: `INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example)
      VALUES(?,?,?,?,?,?,?,?,?,?,0)`,
    args: [id, topicId, options.digest ?? 'v1', ordinal, 'guided_practice', 5,
      publicJson, privateJson, reviewJson, options.valid ?? 1],
  });
}

function request(path: string, uid: string | null, body?: unknown) {
  const headers: Record<string, string> = {};
  if (uid) headers.Authorization = 'Bearer ' + uid;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return new Request('https://medhora.test' + path, {
    method: body !== undefined ? 'POST' : 'GET',
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

async function call(path: string, uid: string | null, body?: unknown) {
  const response = await worker.fetch(request(path, uid, body), {
    ENVIRONMENT: 'test',
    FIREBASE_PROJECT_ID: 'medhora-test-project',
    TURSO_DATABASE_URL: 'libsql://test.example',
  });
  return { status: response.status, data: await response.json() as Record<string, any> };
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-review-'));
  raw = createClient({ url: 'file:' + join(dir, 'review.db') });
  await applyMigrations();
  // Applying the add-only migration twice must be safe.
  await raw.executeMultiple(readFileSync(join(process.cwd(), 'migrations', '0009_content_review_release.sql'), 'utf8'));
  dbShim = {
    execute: (input) => raw.execute(input),
    batch: (statements, mode) => raw.batch(statements, mode),
    close: () => {},
  };
  vi.mocked(getDb).mockReturnValue(dbShim as unknown as ReturnType<typeof getDb>);
  worker = createWorker(async (token) => token);
});

afterAll(() => {
  raw.close();
  rmSync(dir, { recursive: true, force: true });
});

beforeEach(async () => {
  seq += 1;
  for (let i = 0; i < 3; i += 1) {
    await seedUser(`reviewer-${seq}-${i}`, 'reviewer');
  }
  await seedUser(`admin-${seq}`, 'admin');
  await seedUser(`student-${seq}`, 'student');
});

describe('MEDHORA port of pilot content review and release', () => {
  it('returns a per-topic sign-off queue with pass/fail checks and one reviewer sign-off per question', async () => {
    const topic = `topic-queue-${seq}`;
    const reviewer = `reviewer-${seq}-0`;
    await seedTopic(topic, 'v1', 2);
    await seedQuestion(topic, `good-${seq}`, 0);
    await seedQuestion(topic, `bad-${seq}`, 1, { publicationStatus: 'unpublished_draft' });

    const queueResult = await call(`/api/signoff-queue/${topic}`, reviewer);
    expect(queueResult.status).toBe(200);
    expect(queueResult.data.summary).toMatchObject({ total: 2, approved: 0, rejected: 0, missing: 2 });
    const good = queueResult.data.questions.find((item: any) => item.id === `good-${seq}`);
    const bad = queueResult.data.questions.find((item: any) => item.id === `bad-${seq}`);
    expect(good.checks.every((check: any) => check.passed)).toBe(true);
    expect(bad.checks.some((check: any) => check.code === 'publication_status' && !check.passed)).toBe(true);
    expect(good.text).toBe('Synthetic prompt good-' + seq);
    expect(good.answer).toBe('42');
    expect(good.dimensions).toEqual(['curriculum', 'mathematics', 'hintSafety']);

    const saved = await call(`/api/signoff/${topic}/good-${seq}`, reviewer, {
      decision: 'approved', comment: 'Synthetic approval.', expectedContentHash: good.contentHash,
    });
    expect(saved.status).toBe(200);
    expect(saved.data.saved).toBe(true);
    expect(saved.data.signoff.reviewer_uid).toBe(reviewer);
    expect(saved.data.signoff.comment).toBe('Synthetic approval.');
    expect(saved.data.signoff.created_at).toEqual(expect.any(String));
    expect(saved.data.signoff.review_pass).toBe(1);
    expect(saved.data.contentHash).toBe(good.contentHash);

    expect((await call(`/api/signoff/${topic}/good-${seq}`, `student-${seq}`, {
      decision: 'approved', comment: 'Not allowed.',
    })).status).toBe(403);
    expect((await call(`/api/signoff/${topic}/good-${seq}`, reviewer, {
      decision: 'approved', comment: 'Stale hash.', expectedContentHash: 'wrong',
    })).status).toBe(409);
    expect((await call(`/api/signoff/${topic}/good-${seq}`, reviewer, {
      decision: 'maybe', comment: 'Invalid decision.',
    })).status).toBe(400);

    const gate = await evaluateTopicReleaseGate(raw, topic);
    expect(gate.canRelease).toBe(false);
    expect(gate.reasons.some((reason) => reason.includes('bad-' + seq))).toBe(true);
    expect((await call(`/api/release-gates`, `student-${seq}`)).status).toBe(403);
    expect((await call(`/api/release-gates`, reviewer)).status).toBe(200);
  });

  it('signs off all passing questions in one action and skips failing or current approvals', async () => {
    const topic = `topic-batch-${seq}`;
    const reviewer = `reviewer-${seq}-0`;
    await seedTopic(topic, 'v1', 3);
    await seedQuestion(topic, `pass-a-${seq}`, 0);
    await seedQuestion(topic, `pass-b-${seq}`, 1);
    await seedQuestion(topic, `fail-${seq}`, 2, { publicationStatus: 'unpublished_draft' });

    const first = await call(`/api/signoff-batch/${topic}`, reviewer, { comment: 'Synthetic batch approval.' });
    expect(first.status).toBe(200);
    expect(first.data).toEqual({ approved: 2, skipped: 1 });

    const second = await call(`/api/signoff-batch/${topic}`, reviewer, { comment: 'Synthetic repeat.' });
    expect(second.data).toEqual({ approved: 0, skipped: 3 });
    expect((await call(`/api/signoff-batch/${topic}`, reviewer, { comment: '   ' })).status).toBe(400);
    expect((await call(`/api/signoff-batch/${topic}`, `student-${seq}`, { comment: 'No access.' })).status).toBe(403);

    const events = await raw.execute({
      sql: "SELECT details FROM review_events WHERE topic_id=? AND action='signoff'", args: [topic],
    });
    expect(events.rows.length).toBe(2);
  });

  it('refuses a release with a blocked question, releases a fully signed topic and withdraws in batch', async () => {
    const admin = `admin-${seq}`;
    const reviewer = `reviewer-${seq}-0`;
    const ready = `topic-ready-${seq}`;
    const blocked = `topic-blocked-${seq}`;
    await seedTopic(ready, 'v1', 1);
    await seedQuestion(ready, `ready-q-${seq}`, 0);
    await seedTopic(blocked, 'v1', 1);
    await seedQuestion(blocked, `blocked-q-${seq}`, 0);

    expect((await call(`/api/signoff/${ready}/ready-q-${seq}`, reviewer, {
      decision: 'approved', comment: 'Synthetic approval.',
    })).status).toBe(200);
    expect((await call(`/api/release-gate/${ready}`, reviewer)).data.canRelease).toBe(true);
    expect((await call(`/api/release-gate/${ready}`, `student-${seq}`)).status).toBe(403);
    expect((await call(`/api/release-gate/missing-${seq}`, reviewer)).status).toBe(404);

    expect((await call('/api/release-batch', reviewer, { topicIds: [ready] })).status).toBe(403);
    const refused = await call('/api/release-batch', admin, { topicIds: [ready, blocked] });
    expect(refused.status).toBe(409);
    expect(refused.data.released).toBe(false);
    expect(refused.data.refused[0].topicId).toBe(blocked);
    expect((await raw.execute({ sql: `SELECT release_digest FROM topics WHERE id=?`, args: [ready] })).rows[0]!.release_digest).toBeNull();

    const released = await call('/api/release-batch', admin, { topicIds: [ready] });
    expect(released.status).toBe(200);
    expect(released.data.released).toBe(true);
    expect(released.data.releasedTopics).toEqual([ready]);
    const audit = await raw.execute({ sql: "SELECT action,actor_uid,topic_id FROM release_audit WHERE topic_id=?", args: [ready] });
    expect(audit.rows.length).toBe(1);
    expect(audit.rows[0]!.action).toBe('release');
    expect(audit.rows[0]!.actor_uid).toBe(admin);
    expect((await raw.execute({ sql: 'SELECT release_digest,published_by FROM topics WHERE id=?', args: [ready] })).rows[0]!.release_digest).toBe('v1');

    const withdrawn = await call('/api/withdraw-batch', admin, { topicIds: [ready], note: 'Synthetic withdrawal reason.' });
    expect(withdrawn.status).toBe(200);
    expect(withdrawn.data.withdrawn).toBe(true);
    expect((await raw.execute({ sql: 'SELECT release_digest FROM topics WHERE id=?', args: [ready] })).rows[0]!.release_digest).toBeNull();
    const withdrawAudit = await raw.execute({ sql: "SELECT action,note FROM release_audit WHERE topic_id=? AND action='withdraw'", args: [ready] });
    expect(withdrawAudit.rows.length).toBe(1);
    expect(withdrawAudit.rows[0]!.note).toBe('Synthetic withdrawal reason.');
    expect((await call('/api/withdraw-batch', admin, { topicIds: [ready], note: 'x' })).status).toBe(409);
    expect((await call('/api/withdraw-batch', reviewer, { topicIds: [ready], note: 'x' })).status).toBe(403);
  });

  it('reports a compact gate list and refuses content edited after sign-off', async () => {
    const admin = `admin-${seq}`;
    const reviewer = `reviewer-${seq}-0`;
    const topic = `topic-edit-${seq}`;
    await seedTopic(topic, 'v1', 1);
    await seedQuestion(topic, `edit-q-${seq}`, 0);

    const list = await listTopicReleaseGates(raw);
    const summary = list.find((item) => item.id === topic);
    expect(summary).toBeTruthy();
    expect(summary!.gate.canRelease).toBe(false);
    expect(summary!.gate.reasons.length).toBe(1);
    expect(summary!.gate.reasons[0]).toContain('have no sign-off');

    const queue = await getReviewQueue(raw, topic);
    const originalHash = queue!.questions[0]!.contentHash;
    expect((await call(`/api/signoff/${topic}/edit-q-${seq}`, reviewer, {
      decision: 'approved', comment: 'Synthetic approval before edit.',
    })).status).toBe(200);
    expect((await evaluateTopicReleaseGate(raw, topic)).canRelease).toBe(true);

    await raw.execute({
      sql: 'UPDATE questions SET review_json=? WHERE id=?',
      args: [JSON.stringify({ prompt: 'Edited synthetic prompt.', answer: '42', options: [], hintLadder: { L0: 'hint' }, workedSolution: 'solution' }), `edit-q-${seq}`],
    });
    const changed = await getReviewQueue(raw, topic);
    expect(changed!.questions[0]!.contentHash).not.toBe(originalHash);
    expect(changed!.questions[0]!.reviewPass).toBe(2);
    expect(changed!.questions[0]!.signoff).toBeNull();
    expect((await evaluateTopicReleaseGate(raw, topic)).canRelease).toBe(false);
    expect((await call('/api/release-batch', admin, { topicIds: [topic] })).status).toBe(409);
  });

  it('serves the reviewer queue, saves review decisions and enforces independent approvals for release', async () => {
    const admin = `admin-${seq}`;
    const reviewer1 = `reviewer-${seq}-0`;
    const reviewer2 = `reviewer-${seq}-1`;
    const topic = `topic-review-${seq}`;
    const qid = `review-q-${seq}`;
    await seedTopic(topic, 'v1', 1);
    await seedQuestion(topic, qid, 0);

    const queue = await call(`/api/review-queue/${topic}?dimension=curriculum`, reviewer1);
    expect(queue.status).toBe(200);
    expect(queue.data).toEqual({ nextOrdinal: 0, remaining: 1 });
    expect((await call(`/api/review-queue/${topic}?dimension=bad`, reviewer1)).status).toBe(400);

    const page = await call(`/api/review/${topic}?ordinal=0`, reviewer1);
    expect(page.status).toBe(200);
    expect(page.data.digest).toBe('v1');
    expect(page.data.total).toBe(1);
    expect(page.data.decisions).toEqual([]);
    expect(page.data.question.answer).toBe('42');
    expect((await call(`/api/review/${topic}?ordinal=99`, reviewer1)).status).toBe(404);

    expect((await call(`/api/review/${topic}/${qid}`, reviewer1, {
      dimension: 'curriculum', decision: 'changes_requested', note: '', digest: 'v1',
    })).status).toBe(400);
    expect((await call(`/api/review/${topic}/${qid}`, reviewer1, {
      dimension: 'curriculum', decision: 'approve', note: '', digest: 'stale',
    })).status).toBe(409);

    for (const dimension of ['curriculum', 'mathematics', 'hintSafety']) {
      for (const reviewer of [reviewer1, reviewer2]) {
        expect((await call(`/api/review/${topic}/${qid}`, reviewer, {
          dimension, decision: 'approve', note: 'Synthetic approval.', digest: 'v1',
        })).status).toBe(200);
      }
    }
    const afterDecisions = await call(`/api/review/${topic}?ordinal=0`, reviewer1);
    expect(afterDecisions.data.decisions.length).toBe(6);
    expect((await call(`/api/review-queue/${topic}?dimension=curriculum`, reviewer1)).data.remaining).toBe(0);
    expect((await call(`/api/release/${topic}`, reviewer1, { digest: 'v1' })).status).toBe(403);

    const released = await call(`/api/release/${topic}`, admin, { digest: 'v1' });
    expect(released.status).toBe(200);
    expect((await raw.execute({ sql: 'SELECT release_digest,published_by FROM topics WHERE id=?', args: [topic] })).rows[0]!.release_digest).toBe('v1');
    expect((await call(`/api/withdraw/${topic}`, admin, { note: 'Synthetic note.' })).status).toBe(200);
    expect((await raw.execute({ sql: 'SELECT release_digest FROM topics WHERE id=?', args: [topic] })).rows[0]!.release_digest).toBeNull();
  });
});
