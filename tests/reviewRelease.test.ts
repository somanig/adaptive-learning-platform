import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createWorker, type D1Database, type D1Result, type D1Statement } from '../cloudflare/worker';
import { evaluateTopicReleaseGate, getReviewQueue } from '../cloudflare/reviewRelease';

// Synthetic test fixtures only. No real reviewer decisions are created here.
const migrationFiles = readdirSync('cloudflare/migrations').filter((file) => file.endsWith('.sql')).sort();

function makeDatabase() {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of migrationFiles) sqlite.exec(readFileSync('cloudflare/migrations/' + file, 'utf8'));
  class Statement implements D1Statement {
    values: (string | number | null)[] = [];
    constructor(readonly sql: string) {}
    bind(...values: unknown[]) { this.values = values as (string | number | null)[]; return this; }
    async first<T>() { return (sqlite.prepare(this.sql).get(...this.values) ?? null) as T | null; }
    async all<T>(): Promise<D1Result<T>> {
      return { results: sqlite.prepare(this.sql).all(...this.values) as T[], meta: { changes: 0, rows_read: 0, rows_written: 0 } };
    }
    async run(): Promise<D1Result> {
      const statement = sqlite.prepare(this.sql);
      const result = statement.run(...this.values);
      return { results: [], meta: { changes: Number(result.changes), rows_read: 0, rows_written: Number(result.changes) } };
    }
  }
  const db: D1Database = {
    prepare: (sql) => new Statement(sql),
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results: D1Result[] = [];
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { db, sqlite };
}

function seedUser(sqlite: DatabaseSync, uid: string, role: string) {
  sqlite.prepare('INSERT INTO users(uid,role,enabled) VALUES(?,?,1)').run(uid, role);
}

function seedTopic(sqlite: DatabaseSync, id: string, questionCount: number, digest = 'v1') {
  sqlite.prepare(`INSERT INTO topics(id,objective_id,digest,objective_json,question_count)
    VALUES(?,?,?,?,?)`).run(id, 'objective-' + id, digest,
    JSON.stringify({ title: 'Synthetic topic ' + id, pathway: 'P6 Standard' }), questionCount);
}

function seedQuestion(sqlite: DatabaseSync, topicId: string, id: string, ordinal: number, prompt: string) {
  const publicJson = JSON.stringify({
    questionId: id, stem: prompt, optionsPublic: [], hintsSafe: {}, format: 'numeric',
    publicationStatus: 'published', quarantineStatus: 'none', requiresHumanReview: false, isActive: true,
  });
  const privateJson = JSON.stringify({
    evaluator: {
      evaluatorId: 'synthetic_eval_' + id, evaluatorVersion: '1.0.0',
      evaluatorType: 'deterministic_numeric', canonicalAnswer: '42', allowEquivalentForms: true,
    },
    explanation: 'Synthetic explanation.',
  });
  const reviewJson = JSON.stringify({
    prompt, answer: '42', options: [], hintLadder: { L0: 'Synthetic hint' },
    workedSolution: 'Synthetic worked solution.',
  });
  sqlite.prepare(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example)
    VALUES(?,?,?,?,?,?,?,?,?,1,0)`).run(id, topicId, 'v1', ordinal, 'guided_practice', 5,
    publicJson, privateJson, reviewJson);
}

function harness() {
  const { db, sqlite } = makeDatabase();
  seedUser(sqlite, 'reviewer-1', 'reviewer');
  seedUser(sqlite, 'reviewer-2', 'reviewer');
  seedUser(sqlite, 'admin-1', 'admin');
  seedUser(sqlite, 'student-1', 'student');
  const allow = { limit: async () => ({ success: true }) };
  const worker = createWorker(async (token) => token);
  const env = {
    DATABASE: db, FIREBASE_PROJECT_ID: 'test',
    API_IP_LIMITER: allow, USER_API_LIMITER: allow, USER_WRITE_LIMITER: allow,
  };
  async function call(path: string, uid: string, body?: object) {
    const response = await worker.fetch(new Request('https://pilot.test/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + uid, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }), env);
    return { status: response.status, data: await response.json() as any };
  }
  return { db, sqlite, call };
}

test('synthetic reviewer queue shows question text, answer, topic, dimensions and checks', async () => {
  const { sqlite, db } = harness();
  try {
    seedTopic(sqlite, 'topic-a', 1);
    seedQuestion(sqlite, 'topic-a', 'question-a', 0, 'Synthetic: What is 6 × 7?');
    const queue = await getReviewQueue(db, 'topic-a');
    assert.ok(queue);
    assert.equal(queue.topic.id, 'topic-a');
    assert.equal(queue.topic.title, 'Synthetic topic topic-a');
    assert.equal(queue.questions.length, 1);
    const question = queue.questions[0];
    assert.equal(question.text, 'Synthetic: What is 6 × 7?');
    assert.equal(question.answer, '42');
    assert.deepEqual(question.dimensions, ['curriculum', 'mathematics', 'hintSafety']);
    assert.ok(question.checks.some((check) => check.code === 'valid_answer' && check.passed));
    assert.ok(question.checks.some((check) => check.code === 'publication_status' && check.passed));
    assert.equal(question.signoff, null);
  } finally { sqlite.close(); }
});

test('synthetic sign-off records reviewer uid, comment, timestamp and content hash', async () => {
  const { sqlite, call } = harness();
  try {
    seedTopic(sqlite, 'topic-a', 1);
    seedQuestion(sqlite, 'topic-a', 'question-a', 0, 'Synthetic: What is 6 × 7?');
    const queue = (await call('signoff-queue/topic-a', 'reviewer-1')).data;
    const contentHash = queue.questions[0].contentHash as string;
    const saved = await call('signoff/topic-a/question-a', 'reviewer-1', {
      decision: 'approved', comment: 'Synthetic approval comment.', expectedContentHash: contentHash,
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.data.saved, true);
    const row = sqlite.prepare(`SELECT reviewer_uid,decision,comment,created_at,content_hash,review_pass
      FROM question_signoffs WHERE question_id=?`).get('question-a') as {
      reviewer_uid: string; decision: string; comment: string; created_at: string;
      content_hash: string; review_pass: number;
    };
    assert.equal(row.reviewer_uid, 'reviewer-1');
    assert.equal(row.decision, 'approved');
    assert.equal(row.comment, 'Synthetic approval comment.');
    assert.equal(row.content_hash, contentHash);
    assert.equal(row.review_pass, 1);
    assert.ok(Number.isFinite(Date.parse(row.created_at)));
    assert.equal((await call('signoff/topic-a/question-a', 'student-1', {
      decision: 'approved', comment: 'Not allowed.',
    })).status, 403);
    assert.equal((await call('signoff/topic-a/question-a', 'reviewer-2', {
      decision: 'approved', comment: 'Stale hash.', expectedContentHash: 'wrong-hash',
    })).status, 409);
  } finally { sqlite.close(); }
});

test('synthetic release gate refuses one unapproved question, passes fully approved topic, audits release and withdrawal', async () => {
  const { sqlite, db, call } = harness();
  try {
    seedTopic(sqlite, 'topic-a', 2);
    seedQuestion(sqlite, 'topic-a', 'question-a', 0, 'Synthetic: What is 6 × 7?');
    seedQuestion(sqlite, 'topic-a', 'question-b', 1, 'Synthetic: What is 40 + 2?');
    await call('signoff/topic-a/question-a', 'reviewer-1', {
      decision: 'approved', comment: 'Synthetic review of first question.',
    });
    const blocked = await evaluateTopicReleaseGate(db, 'topic-a');
    assert.equal(blocked.canRelease, false);
    assert.ok(blocked.reasons.some((reason) => reason.includes('question-b') && reason.includes('no sign-off')));
    const blockedRelease = await call('release-batch', 'admin-1', { topicIds: ['topic-a'] });
    assert.equal(blockedRelease.status, 409);
    assert.equal(blockedRelease.data.released, false);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM release_audit').get() as { n: number }).n), 0);

    await call('signoff/topic-a/question-b', 'reviewer-1', {
      decision: 'approved', comment: 'Synthetic review of second question.',
    });
    const ready = await call('release-gate/topic-a', 'reviewer-1');
    assert.equal(ready.status, 200);
    assert.equal(ready.data.canRelease, true);
    assert.deepEqual(ready.data.reasons, []);

    assert.equal((await call('release-batch', 'reviewer-1', { topicIds: ['topic-a'] })).status, 403);
    const released = await call('release-batch', 'admin-1', { topicIds: ['topic-a'] });
    assert.equal(released.status, 200);
    assert.equal(released.data.released, true);
    const topic = sqlite.prepare('SELECT release_digest,published_by,published_at FROM topics WHERE id=?')
      .get('topic-a') as { release_digest: string; published_by: string; published_at: string };
    assert.equal(topic.release_digest, 'v1');
    assert.equal(topic.published_by, 'admin-1');
    assert.ok(Number.isFinite(Date.parse(topic.published_at)));
    const releaseAudit = sqlite.prepare(`SELECT action,actor_uid,acted_at,topic_id,batch_id,digest
      FROM release_audit WHERE topic_id=?`).get('topic-a') as {
      action: string; actor_uid: string; acted_at: string; topic_id: string; batch_id: string; digest: string;
    };
    assert.equal(releaseAudit.action, 'release');
    assert.equal(releaseAudit.actor_uid, 'admin-1');
    assert.equal(releaseAudit.digest, 'v1');
    assert.equal(releaseAudit.batch_id, released.data.batchId);
    assert.ok(Number.isFinite(Date.parse(releaseAudit.acted_at)));

    const withdrawn = await call('withdraw-batch', 'admin-1', { topicIds: ['topic-a'], note: 'Synthetic withdrawal reason.' });
    assert.equal(withdrawn.status, 200);
    assert.equal(withdrawn.data.withdrawn, true);
    const afterWithdraw = sqlite.prepare('SELECT release_digest FROM topics WHERE id=?').get('topic-a') as { release_digest: string | null };
    assert.equal(afterWithdraw.release_digest, null);
    const withdrawAudit = sqlite.prepare(`SELECT action,actor_uid,note FROM release_audit WHERE topic_id=? AND action='withdraw'`)
      .get('topic-a') as { action: string; actor_uid: string; note: string };
    assert.equal(withdrawAudit.actor_uid, 'admin-1');
    assert.equal(withdrawAudit.note, 'Synthetic withdrawal reason.');
  } finally { sqlite.close(); }
});

test('synthetic release gate refuses a question whose text changed after sign-off', async () => {
  const { sqlite, db, call } = harness();
  try {
    seedTopic(sqlite, 'topic-a', 1);
    seedQuestion(sqlite, 'topic-a', 'question-a', 0, 'Synthetic: What is 6 × 7?');
    const queue = (await call('signoff-queue/topic-a', 'reviewer-1')).data;
    const originalHash = queue.questions[0].contentHash as string;
    await call('signoff/topic-a/question-a', 'reviewer-1', {
      decision: 'approved', comment: 'Synthetic approval before edit.',
    });
    assert.equal((await evaluateTopicReleaseGate(db, 'topic-a')).canRelease, true);

    const reviewJson = JSON.parse((sqlite.prepare('SELECT review_json FROM questions WHERE id=?').get('question-a') as { review_json: string }).review_json);
    reviewJson.prompt = 'Synthetic edited text after sign-off.';
    sqlite.prepare('UPDATE questions SET review_json=? WHERE id=?').run(JSON.stringify(reviewJson), 'question-a');

    const gate = await evaluateTopicReleaseGate(db, 'topic-a');
    assert.equal(gate.canRelease, false);
    assert.ok(gate.reasons.some((reason) => reason.includes('content changed after')));
    const changedQueue = (await call('signoff-queue/topic-a', 'reviewer-1')).data;
    assert.notEqual(changedQueue.questions[0].contentHash, originalHash);
    assert.equal(changedQueue.questions[0].reviewPass, 2);
    assert.equal(changedQueue.questions[0].signoff, null);
    const refused = await call('release-batch', 'admin-1', { topicIds: ['topic-a'] });
    assert.equal(refused.status, 409);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM release_audit').get() as { n: number }).n), 0);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM question_signoffs WHERE question_id=?').get('question-a') as { n: number }).n), 1);

    await call('signoff/topic-a/question-a', 'reviewer-2', {
      decision: 'approved', comment: 'Synthetic approval after edit.',
      expectedContentHash: changedQueue.questions[0].contentHash,
    });
    const reapproved = await evaluateTopicReleaseGate(db, 'topic-a');
    assert.equal(reapproved.canRelease, true);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM question_signoffs WHERE question_id=?').get('question-a') as { n: number }).n), 2);
  } finally { sqlite.close(); }
});

test('synthetic batch release refuses every topic in the transaction when one topic fails the gate', async () => {
  const { sqlite, call } = harness();
  try {
    seedTopic(sqlite, 'topic-ready', 1);
    seedQuestion(sqlite, 'topic-ready', 'question-ready', 0, 'Synthetic ready question.');
    seedTopic(sqlite, 'topic-blocked', 1);
    seedQuestion(sqlite, 'topic-blocked', 'question-blocked', 0, 'Synthetic blocked question.');
    await call('signoff/topic-ready/question-ready', 'reviewer-1', {
      decision: 'approved', comment: 'Synthetic approval for ready topic.',
    });
    const result = await call('release-batch', 'admin-1', { topicIds: ['topic-ready', 'topic-blocked'] });
    assert.equal(result.status, 409);
    assert.equal(result.data.released, false);
    assert.equal(result.data.refused[0].topicId, 'topic-blocked');
    assert.ok(result.data.refused[0].reasons.some((reason: string) => reason.includes('question-blocked')));
    assert.ok(!result.data.refused.some((item: any) => item.topicId === 'topic-ready'));
    const readyDigest = sqlite.prepare('SELECT release_digest FROM topics WHERE id=?').get('topic-ready') as { release_digest: string | null };
    assert.equal(readyDigest.release_digest, null);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM release_audit').get() as { n: number }).n), 0);

    const second = await call('release-batch', 'admin-1', { topicIds: ['topic-ready'] });
    assert.equal(second.status, 200);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM release_audit').get() as { n: number }).n), 1);
  } finally { sqlite.close(); }
});

test('realistic live question shape loads through getReviewQueue without throwing', async () => {
  const { sqlite, db } = harness();
  try {
    seedTopic(sqlite, 'topic-live', 1);
    const publicJson = JSON.stringify({
      questionId: 'live-q1', stem: 'Solve 2x = 8.', optionsPublic: [], hintsSafe: {}, format: 'numeric',
      publicationStatus: 'published', quarantineStatus: 'none', requiresHumanReview: false, isActive: true,
    });
    const privateJson = JSON.stringify({
      evaluator: {
        evaluatorId: 'live_eval_sg_math_p6_algebra_equations_q1',
        evaluatorVersion: '1.0.0',
        evaluatorType: 'deterministic_numeric',
        canonicalAnswer: '4',
        acceptedEquivalents: [7, '7', 4],
        unit: '',
        tolerance: 0,
        allowEquivalentForms: true,
        requireSimplified: false,
        stemAllowedNumbers: ['4'],
      },
      explanation: 'Live explanation.',
    });
    const reviewJson = JSON.stringify({
      prompt: 'Solve 2x = 8.', answer: '4', options: [], hintLadder: { L0: 'Live hint' },
      workedSolution: 'Live worked solution.',
    });
    sqlite.prepare(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example,content_review_pass)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      'live-q1', 'topic-live', 'v1', 0, 'guided_practice', 5,
      publicJson, privateJson, reviewJson, 1, 0, 1,
    );
    const queue = await getReviewQueue(db, 'topic-live');
    assert.ok(queue);
    assert.equal(queue.questions.length, 1);
  } finally { sqlite.close(); }
});
