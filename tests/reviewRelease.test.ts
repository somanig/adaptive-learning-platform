import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createWorker, type D1Database, type D1Result, type D1Statement } from '../cloudflare/worker';
import { evaluateTopicReleaseGate, getReviewQueue, saveTopicSignoffs } from '../cloudflare/reviewRelease';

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
    DB: db, FIREBASE_PROJECT_ID: 'test',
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

test('saveTopicSignoffs signs off all passing questions in a 160-question topic', async () => {
  const { sqlite, db } = harness();
  try {
    seedTopic(sqlite, 'topic-bulk', 160);
    for (let i = 0; i < 160; i += 1) {
      seedPublicJson(sqlite, topic-bulk', 'topic-bulk-q' + i, i, 'Bulk question ' + i + '?');
    }
    const result = await saveTopicSignoffs(db, {
      topicId: 'topic-bulk', reviewerUid: 'reviewer-1', comment: 'batch approved',
    });
    assert.equal(result.ok, true);
    assert.equal(result.approved, 160);
    assert.equal(result.skipped, 0);
    assert.equal(result.approvedQuestionIds.length, 160);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM question_signoffs WHERE topic_id=?').get('topic-bulk') as { n: number }).n, 160);
    const gate = await evaluateTopicReleaseGate(db, 'topic-bulk');
    assert.equal(gate.canRelease, true);
    assert.equal(gate.approvedCount, 160);
  } finally { sqlite.close(); }
});

test('saveTopicSignoffs skips one failing question and signs off the rest', async () => {
  const { sqlite, db } = harness();
  try {
    seedTopic(sqlite, 'topic-mixed', 3);
    for (let i = 0; i < 5; i += 1) {
      seedQuestion(sqlite, 'topic-mixed', 'topic-mixed-q' + i, i, 'Mixed question ' + i + '?');
    }
    const publicJson = JSON.parse((sqlite.prepare('SELECT public_json FROM questions WHERE id=?').get('topic-mixed-q1') as { public_json: string }).public_json);
    publicJson.publicationStatus = 'draft';
    sqlite.prepare('UPDATE questions SET public_json=? WHERE id=?').run(JSON.stringify(publicJson), 'topic-mixed-q1');

    const result = await saveTopicSignoffs(db, {
      topicId: 'topic-mixed', reviewerUid: 'reviewer-1', comment: 'batch approved',
    });
    assert.equal(result.ok, true);
    assert.equal(result.approved, 2);
    assert.equal(result.skipped, 1);
    assert.deepEqual(result.skippedQuestions, [{ questionId: 'topic-mixed-q1', checkCode: 'publication_status' }]);
    const gate = await evaluateTopicReleaseGate(db, 'topic-mixed');
    assert.equal(gate.canRelease, false);
  } finally { sqlite.close(); }
});

test('saveTopicSignoffs refuses a non-reviewer caller', async () => {
  const { sqlite, db } = harness();
  try {
    seedTopic(sqlite, 'topic-non-reviewer', 3);
    for (let i = 0; i < 3; i += 1) {
      seedPublicJson(sqlite, 'topic-non-reviewer', 'topic-non-reviewer-q' + i, i, 'Non-reviewer question ' + i + '?');
    }
    const result = await saveTopicSignoffs(db, {
      topicId: 'topic-non-reviewer', reviewerUid: 'student-1', comment: 'batch approved',
    });
    assert.equal(result.ok, false);
    assert.equal(result.status, 403);
  } finally { sqlite.close(); }
});

test('POST /api/signoff-batch/:topic returns 403 for a non-reviewer', async () => {
  const { sqlite, call } = harness();
  try {
    seedTopic(sqlite, 'topic-http-403', 3);
    for (let i = 0; i < 3; i += 1) {
      seedPublicJson(sqlite, 'topic-http-403', 'topic-http-403-q' + i, i, 'HTTP auth question ' + i + '?');
    }
    const response = await call('signoff-batch/topic-http-403', 'student-1', { comment: 'batch approved' });
    assert.equal(response.status, 403);
  } finally { sqlite.close(); }
});

test('saveTopicSignoffs refuses a topic that does not exist', async () => {
  const { sqlite, db } = harness();
  try {
    const result = await saveTopicSignoffs(db, {
      topicId: 'missing-topic', reviewerUid: 'reviewer-1', comment: 'batch approved',
    });
    assert.equal(result.ok, false);
    assert.equal(result.status, 404);
  } finally { sqlite.close(); }
});

test('saveTopicSignoffs refuses a topic with no questions', async () => {
  const { sqlite, db } = harness();
  try {
    seedTopic(sqlite, 'empty-topic', 0);
    const result = await saveTopicSignoffs(db, {
      topicId: 'empty-topic', reviewerUid: 'reviewer-1', comment: 'batch approved',
    });
    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
  } finally { sqlite.close(); }
});

test('saveTopicSignoffs does not sign off a question whose topic digest does not match', async () => {
  const { sqlite, db } = harness();
  try {
    seedTopic(sqlite, 'topic-digest-mismatch', 2);
    for (let i = 0; i < 2; i += 1) {
      seedPublicJson(sqlite, 'topic-digest-mismatch', 'topic-digest-mismatch-q' + i, i, 'Digest mismatch question ' + i + '?');
    }
    sqlite.prepare('UPDATE questions SET digest=? WHERE id=?').run('other-digest', 'topic-digest-mismatch-q0');

    const result = await saveTopicSignoffs(db, {
      topicId: 'topic-digest-mismatch', reviewerUid: 'reviewer-1', comment: 'batch approved',
    });
    assert.equal(result.ok, true);
    assert.equal(result.approved, 1);
    assert.equal(result.skipped, 1);
    assert.deepEqual(result.skippedQuestions, {questionId: 'topic-digest-mismatch-q0', checkCode: 'topic_digest_mismatch'}]);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM question_signoffs WHERE topic_id=?').get('topic-digest-mismatch') as { n: number }).n), 1);
  } finally { sqlite.close(); }
});
