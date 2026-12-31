import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createWorker, type D1Database, type D1Statement, type D1Result } from '../cloudflare/worker';

function database() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('cloudflare/migrations/0001_init.sql', 'utf8'));
  class Statement implements D1Statement {
    values: (string | number | null)[] = [];
    constructor(readonly sql: string) {}
    bind(...values: unknown[]) { this.values = values as (string | number | null)[]; return this; }
    async first<T>() { return (sqlite.prepare(this.sql).get(...this.values) ?? null) as T | null; }
    async all<T>(): Promise<D1Result<T>> {
      return { results: sqlite.prepare(this.sql).all(...this.values) as T[], meta: { changes: 0, rows_read: 0, rows_written: 0 } };
    }
    async run(): Promise<D1Result> {
      const result = sqlite.prepare(this.sql).run(...this.values);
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

test('P6 pilot chooses the nearest unattempted difficulty from scored learner evidence', async () => {
  const { db, sqlite } = database();
  try {
    const allowRateLimit = { limit: async () => ({ success: true }) };
    const worker = createWorker(async (token) => token);
    const env = {
      DATABASE: db,
      FIREBASE_PROJECT_ID: 'test',
      API_IP_LIMITER: allowRateLimit,
      USER_API_LIMITER: allowRateLimit,
      USER_WRITE_LIMITER: allowRateLimit,
    };
    const users = ['s1', 's2', 's3', 's4'];
    for (const uid of users) sqlite.prepare("INSERT INTO users(uid,role) VALUES(?,'student')").run(uid);

    function addTopic(topicId: string, uid: string, difficulty: number, outcome: string, count: number) {
      sqlite.prepare('INSERT INTO topics(id,objective_id,digest,objective_json,question_count,release_digest,published_by) VALUES(?,?,?,?,?,?,?)')
        .run(topicId, 'objective-' + topicId, 'v1', '{}', count + 4, 'v1', 'admin');
      for (let index = 0; index < count; index++) {
        const questionId = topicId + '-history-' + index;
        const ordinal = index;
        sqlite.prepare(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example)
          VALUES(?,?, 'v1',?,'guided_practice',?,?, '{}','{}',1,0)`)
          .run(questionId, topicId, ordinal, difficulty, JSON.stringify({ questionId, stem: 'History ' + index }));
        sqlite.prepare('INSERT INTO attempts(id,uid,question_id,topic_id,outcome,score,request_hash,created_at) VALUES(?,?,?,?,?,?,?,?)')
          .run(topicId + '-attempt-' + index, uid, questionId, topicId, outcome, outcome === 'correct' ? 1 : 0,
            topicId + '-hash-' + index, new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString());
      }
      for (const [suffix, nextDifficulty] of [['floor', 1], ['low', Math.max(1, difficulty - 1)], ['same', difficulty], ['high', Math.min(10, difficulty + 1)]]) {
        const questionId = topicId + '-' + suffix;
        const ordinal = count + (suffix === 'floor' ? 0 : suffix === 'low' ? 1 : suffix === 'same' ? 2 : 3);
        sqlite.prepare(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example)
          VALUES(?,?, 'v1',?,'guided_practice',?,?, '{}','{}',1,0)`)
          .run(questionId, topicId, ordinal, nextDifficulty, JSON.stringify({ questionId, stem: 'Candidate ' + suffix }));
      }
    }

    addTopic('topic-up', 's1', 4, 'correct', 4);
    addTopic('topic-down', 's2', 5, 'incorrect', 4);
    addTopic('topic-skip', 's3', 8, 'skipped', 3);
    addTopic('topic-purpose', 's4', 4, 'correct', 4);
    sqlite.prepare(\"UPDATE questions SET purpose='independent_check' WHERE topic_id='topic-purpose' AND ordinal>=4\").run();

    async function next(topic: string, uid: string, after: number) {
      const response = await worker.fetch(new Request(
        'https://pilot.test/api/next?topic=' + topic + '&after=' + after,
        { headers: { Authorization: 'Bearer ' + uid } },
      ), env);
      assert.equal(response.status, 200);
      return await response.json() as { question: { questionId: string } | null };
    }

    assert.equal((await next('topic-up', 's1', 3)).question?.questionId, 'topic-up-high');
    const unansweredNext = await worker.fetch(new Request(
      'https://pilot.test/api/next?topic=topic-up&after=7',
      { headers: { Authorization: 'Bearer s1' } },
    ), env);
    assert.equal(unansweredNext.status, 409);
    assert.equal((await next('topic-down', 's2', 3)).question?.questionId, 'topic-down-low');
    // Skips are not incorrect evidence: with no scored responses the target remains at level 1.
    assert.equal((await next('topic-skip', 's3', 2)).question?.questionId, 'topic-skip-floor');
    // Guided-practice evidence must not raise the initial independent-check target.
    assert.equal((await next('topic-purpose', 's4', 3)).question?.questionId, 'topic-purpose-floor');
  } finally {
    sqlite.close();
  }
});
