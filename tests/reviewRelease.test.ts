import { expect, test } from 'bun:test';
import { createWorker } from '../cloudflare/worker';
import { evaluateTopicReleaseGate, getReviewQueue, saveTopicSignoffs } from '../cloudflare/reviewRelease';
import { applyMigrations, openTestDb, seedBase } from './testDb';

async function makeQuestion(db: any, topicId: string, ordinal: number, passChecks = true) {
  const publicJson = passChecks
    ? { publicationStatus: 'published', quarantineStatus: 'none', requiresHumanReview: false }
    : { publicationStatus: 'draft', quarantineStatus: 'none', requiresHumanReview: false };
  const privateJson = {
    evaluator: {
      evaluatorType: 'numeric',
      canonicalAnswer: '5',
      acceptedEquivalents: ['5'],
    },
  };
  const reviewJson = { prompt: `Question ${ordinal}`, answer: '5' };
  await db.prepare(`INSERT INTO questions(
    id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,
    valid,example,content_review_pass)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(
      `${topicId}-q${ordinal}`,
      topicId,
      'digest-1',
      ordinal,
      'practice',
      1,
      JSON.stringify(publicJson),
      JSON.stringify(privateJson),
      JSON.stringify(reviewJson),
      1,
      0,
      1,
    ).run();
}

async function seedTopic(db: any, topicId: string, questionCount: number, failingOrdinal?: number) {
  await db.prepare(`INSERT INTO topics(id,digest,objective_json,question_count,release_digest)
    VALUES(?,?,?,?,NULL)`)
    .bind(topicId, 'digest-1', JSON.stringify({ title: `Topic ${topicId}`, pathway: 'math' }), questionCount).run();
  for (let i = 1; i <= questionCount; i += 1) {
    await makeQuestion(db, topicId, i, failingOrdinal !== i);
  }
}

async function createEnabledReviewer(db: any, uid: string, role = 'reviewer') {
  await db.prepare("INSERT INTO users(uid,role,enabled) VALUES(?,?,1)").bind(uid, role).run();
}

async function callBatch(
  env: any,
  uid: string,
  topicId: string,
  comment = 'batch approved',
) {
  const worker = createWorker(async () => uid);
  const request = new Request(`https://example.com/api/signoff-batch/${topicId}`, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer token',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ comment }),
  });
  return worker.fetch(request, env);
}

async function setupEnv() {
  const db = await openTestDb();
  await applyMigrations(db);
  await seedBase(db);
  return { db, env: { DB: db } };
}

async function makeTopicWithQuestions(db: any, topicId: string, count: number, failingOrdinal?: number) {
  await seedTopic(db, topicId, count, failingOrdinal);
}

test('saveTopicSignoffs signs off all passing questions in a 160-question topic', async () => {
  const { db, env } = await setupEnv();
  const topicId = 'sg-math-p6-algebra-equations';
  await makeTopicWithQuestions(db, topicId, 160);
  await createEnabledReviewer(db, 'reviewer-1');
  const result = await saveTopicSignoffs(db, {
    topicId,
    reviewerUid: 'reviewer-1',
    comment: 'batch approved',
  });
  expect(result.ok).toBe(true);
  expect(result.approved).toBe(160);
  expect(result.skipped).toBe(0);
  expect(result.approvedQuestionIds).toHaveLength(160);
  const signoffs = await db.prepare('SELECT count(*) AS count FROM question_signoffs WHERE topic_id=?')
    .bind(topicId).first<{ count: number }>();
  expect(signoffs?.count).toBe(160);
  const gate = await evaluateTopicReleaseGate(db, topicId);
  expect(gate.canRelease).toBe(true);
  expect(gate.approvedCount).toBe(160);
});

test('saveTopicSignoffs skips one failing question and signs off the rest', async () => {
  const { db, env } = await setupEnv();
  const topicId = 'topic-with-failure';
  await makeTopicWithQuestions(db, topicId, 3, 2);
  await createEnabledReviewer(db, 'reviewer-1');
  const result = await saveTopicSignoffs(db, {
    topicId,
    reviewerUid: 'reviewer-1',
    comment: 'batch approved',
  });
  expect(result.ok).toBe(true);
  expect(result.approved).toBe(2);
  expect(result.skipped).toBe(1);
  expect(result.skippedQuestions).toEqual([{ questionId: `${topicId}-q2`, checkCode: 'publication_status' }]);
  const gate = await evaluateTopicReleaseGate(db, topicId);
  expect(gate.canRelease).toBe(false);
});

test('saveTopicSignoffs refuses a non-reviewer caller', async () => {
  const { db, env } = await setupEnv();
  const topicId = 'topic-non-reviewer';
  await makeTopicWithQuestions(db, topicId, 3);
  await db.prepare("INSERT INTO users(uid,role,enabled) VALUES(?,?,1)").bind('student-1', 'student').run();
  const result = await saveTopicSignoffs(db, {
    topicId,
    reviewerUid: 'student-1',
    comment: 'batch approved',
  });
  expect(result.ok).toBe(false);
  expect(result.status).toBe(403);
});

test('POST /api/signoff-batch/:topic returns 403 for a non-reviewer', async () => {
  const { db, env } = await setupEnv();
  const topicId = 'topic-http-403';
  await makeTopicWithQuestions(db, topicId, 3);
  await db.prepare("INSERT INTO users(uid,role,enabled) VALUES(?,?,1)").bind('student-1', 'student').run();
  const response = await callBatch(env, 'student-1', topicId);
  expect(response.status).toBe(403);
});

test('saveTopicSignoffs refuses a topic that does not exist', async () => {
  const { db, env } = await setupEnv();
  await createEnabledReviewer(db, 'reviewer-1');
  const result = await saveTopicSignoffs(db, {
    topicId: 'missing-topic',
    reviewerUid: 'reviewer-1',
    comment: 'batch approved',
  });
  expect(result.ok).toBe(false);
  expect(result.status).toBe(404);
});

test('saveTopicSignoffs refuses a topic with no questions', async () => {
  const { db, env } = await setupEnv();
  await db.prepare(`INSERT INTO topics(id,digest,objective_json,question_count,release_digest)
    VALUES(?,?,?,?,NULL)`).bind('empty-topic', 'digest-1', JSON.stringify({ title: 'Empty topic', pathway: 'math' }), 0).run();
  await createEnabledReviewer(db, 'reviewer-1');
  const result = await saveTopicSignoffs(db, {
    topicId: 'empty-topic',
    reviewerUid: 'reviewer-1',
    comment: 'batch approved',
  });
  expect(result.ok).toBe(false);
  expect(result.status).toBe(400);
});

test('saveTopicSignoffs does not sign off a question whose topic digest does not match', async () => {
  const { db, env } = await setupEnv();
  const topicId = 'topic-digest-mismatch';
  await makeTopicWithQuestions(db, topicId, 2);
  await db.prepare('UPDATE questions SET digest=? WHERE id=?')
    .bind('other-digest', `${topicId}-q1`).run();
  await createEnabledReviewer(db, 'reviewer-1');
  const result = await saveTopicSignoffs(db, {
    topicId,
    reviewerUid: 'reviewer-1',
    comment: 'batch approved',
  });
  expect(result.ok).toBe(true);
  expect(result.approved).toBe(1);
  expect(result.skipped).toBe(1);
  expect(result.skippedQuestions).toEqual([{ questionId: `${topicId}-q1`, checkCode: 'topic_digest_mismatch' }]);
  const signoffs = await db.prepare('SELECT count(*) AS count FROM question_signoffs WHERE topic_id=?')
    .bind(topicId).first<{ count: number }>();
  expect(signoffs?.count).toBe(1);
});
