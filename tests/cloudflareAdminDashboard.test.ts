import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createWorker, type D1Database, type D1Result, type D1Statement } from '../cloudflare/worker';

// Synthetic fixtures only. No real learner data, answers or admin accounts.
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
      if (this.sql.includes('RETURNING')) {
        return { results: statement.all(...this.values), meta: { changes: 0, rows_read: 0, rows_written: 0 } };
      }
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
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    },
  };
  return { db, sqlite };
}

function seedUser(sqlite: DatabaseSync, uid: string, role: string) {
  sqlite.prepare('INSERT INTO users(uid,role,enabled) VALUES(?,?,1)').run(uid, role);
}

function seedTopic(sqlite: DatabaseSync, id: string) {
  sqlite.prepare(`INSERT INTO topics(id,objective_id,digest,objective_json,question_count)
    VALUES(?,?,?,?,1)`).run(id, 'objective-' + id, 'v1', JSON.stringify({ title: 'Synthetic topic ' + id, pathway: 'P6 Standard' }));
}

function seedQuestion(sqlite: DatabaseSync, topicId: string, id: string) {
  const publicJson = JSON.stringify({
    questionId: id, stem: 'Synthetic question', optionsPublic: [], hintsSafe: {}, format: 'numeric',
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
    prompt: 'Synthetic question', answer: '42', options: [], hintLadder: { L0: 'Synthetic hint' },
    workedSolution: 'Synthetic worked solution.',
  });
  sqlite.prepare(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example)
    VALUES(?,?,?,?,?,?,?,?,?,1,0)`).run(id, topicId, 'v1', 0, 'guided_practice', 5, publicJson, privateJson, reviewJson);
}

function harness() {
  const { db, sqlite } = makeDatabase();
  seedUser(sqlite, 'admin-1', 'admin');
  seedUser(sqlite, 'rev-1', 'reviewer');
  seedUser(sqlite, 'stu-1', 'student');
  seedTopic(sqlite, 'topic-1');
  seedQuestion(sqlite, 'topic-1', 'question-1');
  sqlite.prepare(`INSERT INTO enrollment_requests(uid,email,status,created_at,decided_at,decided_by)
    VALUES('stu-1','student@example.test','approved','2026-12-29T00:00:00.000Z','2026-12-29T00:01:00.000Z','admin-1')`).run();
  sqlite.prepare(`INSERT INTO enrollment_requests(uid,email,status,created_at)
    VALUES('new-1','new@example.test','pending','2026-12-30T00:00:00.000Z')`).run();
  const allow = { limit: async () => ({ success: true }) };
  const env = { DATABASE: db, FIREBASE_PROJECT_ID: 'test', API_IP_LIMITER: allow, USER_API_LIMITER: allow, USER_WRITE_LIMITER: allow };
  const worker = createWorker(async (token) => token);
  async function call(path: string, uid: string | null, body?: object) {
    const response = await worker.fetch(new Request('https://pilot.test/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(uid ? { Authorization: 'Bearer ' + uid } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }), env);
    return { status: response.status, data: await response.json() as any };
  }
  return { sqlite, call };
}

test('admin endpoints refuse anonymous and non-admin callers with 401 and 403', async () => {
  const { call } = harness();
  assert.equal((await call('admin/overview', null)).status, 401);
  assert.equal((await call('admin/users', null)).status, 401);
  assert.equal((await call('admin/users/stu-1', null, { role: 'admin' })).status, 401);
  assert.equal((await call('admin/questions', null)).status, 401);
  for (const uid of ['stu-1', 'rev-1']) {
    assert.equal((await call('admin/overview', uid)).status, 403);
    assert.equal((await call('admin/users', uid)).status, 403);
    assert.equal((await call('admin/questions', uid)).status, 403);
    assert.equal((await call('admin/users/stu-1', uid, { role: 'admin' })).status, 403);
  }
  // A disabled admin is refused.
  const { sqlite, call: call2 } = harness();
  sqlite.prepare("UPDATE users SET enabled=0 WHERE uid='admin-1'").run();
  assert.equal((await call2('admin/overview', 'admin-1')).status, 403);
  assert.equal((await call2('admin/users', 'admin-1')).status, 403);
  assert.equal((await call2('admin/questions', 'admin-1')).status, 403);
});

test('admin overview reports counts, release gates and read-only audit entries', async () => {
  const { sqlite, call } = harness();
  sqlite.prepare(`INSERT INTO release_audit(id,batch_id,action,topic_id,digest,actor_uid,acted_at,note,details_json)
    VALUES('audit-1','batch-1','release','topic-1','v1','admin-1','2026-12-30T01:00:00.000Z','Synthetic release note','{}')`).run();
  sqlite.prepare(`INSERT INTO review_events(id,topic_id,question_id,uid,action,details,at)
    VALUES('event-1','topic-1','question-1','rev-1','signoff','{"decision":"approved","comment":"Synthetic comment"}','2026-12-30T02:00:00.000Z')`).run();
  sqlite.prepare(`INSERT INTO ops_daily_counters(day,requests,errors,updated_at)
    VALUES('2026-12-30',12,1,'2026-12-30T23:00:00.000Z')`).run();
  const response = await call('admin/overview', 'admin-1');
  assert.equal(response.status, 200);
  const overview = response.data;
  assert.equal(overview.users.total, 3);
  assert.equal(overview.users.enabled, 3);
  assert.equal(overview.users.byRole.admin, 1);
  assert.equal(overview.users.byRole.reviewer, 1);
  assert.equal(overview.users.byRole.student, 1);
  assert.equal(overview.pendingEnrollments, 1);
  assert.equal(overview.topics.total, 1);
  assert.equal(overview.topics.released, 0);
  assert.equal(overview.questions.total, 1);
  assert.deepEqual(overview.signoffs, { total: 1, signedOff: 0, missing: 1 });
  assert.equal(overview.activity.recentDaily[0].requests, 12);
  assert.equal(overview.activity.recentDaily[0].errors, 1);
  assert.equal(overview.releaseGates.length, 1);
  assert.equal(overview.releaseGates[0].id, 'topic-1');
  assert.equal(overview.releaseGates[0].canRelease, false);
  assert.equal(overview.releaseGates[0].released, false);
  assert.equal(overview.audit.length, 2);
  assert.equal(overview.audit[0].source, 'review');
  assert.equal(overview.audit[0].action, 'signoff');
  assert.match(overview.audit[0].reason, /Synthetic comment/);
  assert.equal(overview.audit[1].source, 'release');
  assert.equal(overview.audit[1].action, 'release');
  assert.equal(overview.audit[1].topicId, 'topic-1');
  assert.equal(overview.audit[1].reason, 'Synthetic release note');

  // Admin account list joins the enrollment email.
  const users = await call('admin/users', 'admin-1');
  assert.equal(users.status, 200);
  const student = users.data.users.find((row: any) => row.uid === 'stu-1');
  assert.equal(student.email, 'student@example.test');
  assert.equal(student.role, 'student');
  assert.equal(student.enabled, 1);
});

test('admin can approve requests and change roles, and cannot change own account', async () => {
  const { sqlite, call } = harness();
  // Reuse the existing enrollment endpoint.
  assert.equal((await call('enrollments/new-1', 'admin-1', { decision: 'approve', role: 'guardian' })).status, 200);
  assert.equal((await call('admin/overview', 'admin-1')).data.pendingEnrollments, 0);
  assert.equal((await call('me', 'new-1')).data.role, 'guardian');

  // Invalid role and unknown account are rejected.
  assert.equal((await call('admin/users/stu-1', 'admin-1', { role: 'superuser' })).status, 400);
  assert.equal((await call('admin/users/missing-uid', 'admin-1', { role: 'reviewer' })).status, 404);
  assert.equal((await call('admin/users/stu-1', 'admin-1', {})).status, 400);

  // Role change persists.
  const promoted = await call('admin/users/stu-1', 'admin-1', { role: 'reviewer' });
  assert.equal(promoted.status, 200);
  assert.equal(promoted.data.user.role, 'reviewer');
  assert.equal((await call('me', 'stu-1')).data.role, 'reviewer');

  // Disable blocks sign-in, enable restores it.
  assert.equal((await call('admin/users/stu-1', 'admin-1', { enabled: false })).status, 200);
  assert.equal((await call('me', 'stu-1')).status, 403);
  assert.equal((await call('admin/users/stu-1', 'admin-1', { enabled: true })).status, 200);
  assert.equal((await call('me', 'stu-1')).data.role, 'reviewer');

  // An admin cannot change their own role or access.
  assert.equal((await call('admin/users/admin-1', 'admin-1', { enabled: false })).status, 409);
  assert.equal((await call('admin/users/admin-1', 'admin-1', { role: 'student' })).status, 409);
  assert.equal(sqlite.prepare("SELECT role,enabled FROM users WHERE uid='admin-1'").get()?.role, 'admin');
});

test('approve questions tab lists waiting questions and approves through the sign-off endpoint', async () => {
  const { sqlite, call } = harness();
  const listing = await call('admin/questions', 'admin-1');
  assert.equal(listing.status, 200);
  assert.equal(listing.data.waitingCount, 1);
  assert.equal(listing.data.totalCount, 1);
  assert.equal(listing.data.topics.length, 1);
  const topic = listing.data.topics[0];
  assert.equal(topic.id, 'topic-1');
  assert.equal(topic.pendingChange, false);
  assert.equal(topic.canRelease, false);
  const question = topic.questions[0];
  assert.equal(question.id, 'question-1');
  assert.equal(question.status, 'waiting');
  assert.equal(question.checksPassed, true);
  assert.match(question.text, /Synthetic question/);
  assert.equal(typeof question.contentHash, 'string');
  assert.ok(question.contentHash.length > 0);

  // The existing sign-off endpoint still requires a comment.
  const approved = await call('signoff/topic-1/question-1', 'admin-1', {
    decision: 'approved',
    comment: 'Synthetic admin approval',
    expectedContentHash: question.contentHash,
  });
  assert.equal(approved.status, 200);
  const afterApproval = await call('admin/questions', 'admin-1');
  assert.equal(afterApproval.data.waitingCount, 0);
  assert.equal(afterApproval.data.topics[0].questions[0].status, 'approved');
  assert.equal(afterApproval.data.topics[0].questions[0].signoff.comment, 'Synthetic admin approval');
  assert.equal(afterApproval.data.topics[0].canRelease, true);

  // Editing the question starts a new review pass and shows it as changed.
  const row = sqlite.prepare("SELECT public_json FROM questions WHERE id='question-1'").get() as { public_json: string };
  const edited = JSON.parse(row.public_json);
  edited.stem = 'Synthetic question with a pending change';
  sqlite.prepare("UPDATE questions SET public_json=? WHERE id='question-1'").run(JSON.stringify(edited));
  const afterEdit = await call('admin/questions', 'admin-1');
  assert.equal(afterEdit.data.waitingCount, 1);
  assert.equal(afterEdit.data.topics[0].pendingChange, true);
  assert.equal(afterEdit.data.topics[0].questions[0].status, 'changed');
  assert.equal(afterEdit.data.topics[0].questions[0].changedAfterApproval, true);
  assert.equal(afterEdit.data.topics[0].canRelease, false);
});
