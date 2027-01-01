import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorker, type D1Database, type D1Result, type D1Statement } from '../cloudflare/worker';

// Synthetic fixtures only. No real reviewer, question or learner data is used.
const migrationFiles = readdirSync('cloudflare/migrations').filter((file) => file.endsWith('.sql')).sort();

export interface Harness {
  db: D1Database;
  sqlite: DatabaseSync;
  queries: string[];
  call(path: string, uid: string | null, body?: object): Promise<{ status: number; data: any }>;
}

function wrapDatabase(sqlite: DatabaseSync, queries: string[]) {
  class Statement implements D1Statement {
    values: unknown[] = [];
    constructor(readonly sql: string) {}
    bind(...values: unknown[]) { this.values = values; return this; }
    async first<T>() {
      queries.push(this.sql);
      return (sqlite.prepare(this.sql).get(...(this.values as never[])) ?? null) as T | null;
    }
    async all<T>(): Promise<D1Result<T>> {
      queries.push(this.sql);
      return {
        results: sqlite.prepare(this.sql).all(...(this.values as never[])) as T[],
        meta: { changes: 0, rows_read: 0, rows_written: 0 },
      };
    }
    async run(): Promise<D1Result> {
      queries.push(this.sql);
      const result = sqlite.prepare(this.sql).run(...(this.values as never[]));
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
  return db;
}

export function createSignoffHarness(): Harness {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of migrationFiles) sqlite.exec(readFileSync('cloudflare/migrations/' + file, 'utf8'));
  for (const [uid, role] of [
    ['reviewer-1', 'reviewer'],
    ['reviewer-2', 'reviewer'],
    ['admin-1', 'admin'],
    ['student-1', 'student'],
  ]) {
    sqlite.prepare('INSERT INTO users(uid,role,enabled) VALUES(?,?,1)').run(uid, role);
  }
  const queries: string[] = [];
  const db = wrapDatabase(sqlite, queries);
  const allow = { limit: async () => ({ success: true }) };
  const worker = createWorker(async (token) => token);
  const env = {
    DATABASE: db,
    FIREBASE_PROJECT_ID: 'test',
    API_IP_LIMITER: allow,
    USER_API_LIMITER: allow,
    USER_WRITE_LIMITER: allow,
  };
  async function call(path: string, uid: string | null, body?: object) {
    const headers: Record<string, string> = {};
    if (uid) headers.Authorization = 'Bearer ' + uid;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await worker.fetch(new Request('https://pilot.test/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
    }), env);
    return { status: response.status, data: await response.json() as any };
  }
  return { db, sqlite, queries, call };
}

export function seedTopic(sqlite: DatabaseSync, id: string, title = 'Synthetic topic ' + id): void {
  sqlite.prepare(`INSERT INTO topics(id,objective_id,digest,objective_json,question_count)
    VALUES(?,?,?,?,0)`).run(id, 'objective-' + id, 'v1',
    JSON.stringify({ title, pathway: 'P6 Standard' }));
}

export interface SeedQuestionOptions {
  publicationStatus?: string;
  digest?: string;
  valid?: number;
  publicJsonOverride?: string;
}

export function seedQuestion(
  sqlite: DatabaseSync,
  topicId: string,
  id: string,
  ordinal: number,
  options: SeedQuestionOptions = {},
): void {
  const publicJson = options.publicJsonOverride ?? JSON.stringify({
    questionId: id,
    stem: 'Synthetic question ' + id + ': what is 6 × 7?',
    optionsPublic: [],
    hintsSafe: { L0: 'Synthetic hint' },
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
    prompt: 'Synthetic question ' + id + ': what is 6 × 7?',
    answer: '42',
    options: [],
    hintLadder: { L0: 'Synthetic hint' },
    workedSolution: 'Synthetic worked solution.',
  });
  sqlite.prepare(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,
      public_json,private_json,review_json,valid,example)
    VALUES(?,?,?,?,?,?,?,?,?,?,0)`).run(
    id, topicId, options.digest ?? 'v1', ordinal, 'guided_practice', 5,
    publicJson, privateJson, reviewJson, options.valid ?? 1,
  );
}

/** Makes every review_events insert with the given action fail at the database level. */
export function failAuditInserts(sqlite: DatabaseSync, action: string): void {
  sqlite.exec(`CREATE TRIGGER synthetic_fail_audit BEFORE INSERT ON review_events
    WHEN NEW.action='${action}' BEGIN SELECT RAISE(ABORT,'synthetic audit failure'); END;`);
}
