import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createWorker, type D1Database, type D1Result, type D1Statement } from '../cloudflare/worker';

const migrationFiles = [
  '0001_init.sql',
  '0002_enrollment.sql',
  '0003_independent_reviewers.sql',
  '0004_guardian_children.sql',
  '0005_guardian_consent.sql',
  '0006_guardian_deletion.sql',
];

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
      if (this.sql.includes('RETURNING')) return { results: statement.all(...this.values), meta: { changes: 0, rows_read: 0, rows_written: 0 } };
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

function seedUsers(sqlite: DatabaseSync) {
  for (const [uid, role] of [
    ['guardian-a', 'guardian'],
    ['guardian-b', 'guardian'],
    ['student-a', 'student'],
    ['student-b', 'student'],
    ['admin-1', 'admin'],
  ] as const) sqlite.prepare('INSERT INTO users(uid,role,enabled) VALUES(?,?,1)').run(uid, role);
}

function seedReleasedQuestion(sqlite: DatabaseSync) {
  const evaluator = {
    evaluatorId: 'synthetic_eval',
    evaluatorVersion: '1.0.0',
    evaluatorType: 'deterministic_numeric',
    canonicalAnswer: '42',
  };
  sqlite.prepare(`INSERT INTO topics(id,objective_id,digest,objective_json,question_count,release_digest,published_by,published_at)
    VALUES('topic-synthetic','objective-synthetic','v1','{}',1,'v1','admin-1','2026-12-30T00:00:00.000Z')`).run();
  sqlite.prepare(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example)
    VALUES('question-synthetic','topic-synthetic','v1',0,'guided_practice',1,?,?,?,1,0)`).run(
    JSON.stringify({ questionId: 'question-synthetic', stem: 'Synthetic question', optionsPublic: [], hintsSafe: {}, format: 'numeric' }),
    JSON.stringify({ evaluator, explanation: 'Synthetic explanation' }),
    JSON.stringify({ prompt: 'Synthetic question' }),
  );
}

function seedAttempt(sqlite: DatabaseSync, attemptId: string, uid: string, hash: string, topicId = 'topic-synthetic') {
  sqlite.prepare(`INSERT INTO attempts(id,uid,question_id,topic_id,outcome,score,request_hash,created_at)
    VALUES(?,?,'question-synthetic',?,'correct',1,?,'2026-12-30T00:01:00.000Z')`).run(attemptId, uid, topicId, hash);
}

function harness() {
  const { db, sqlite } = makeDatabase();
  seedUsers(sqlite);
  seedReleasedQuestion(sqlite);
  const allow = { limit: async () => ({ success: true }) };
  const worker = createWorker(async (token) => token);
  const env = {
    DATABASE: db,
    FIREBASE_PROJECT_ID: 'test',
    API_IP_LIMITER: allow,
    USER_API_LIMITER: allow,
    USER_WRITE_LIMITER: allow,
  };
  async function call(path: string, uid: string, body?: object) {
    const response = await worker.fetch(new Request('https://pilot.test/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + uid, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }), env);
    return { status: response.status, data: await response.json() as any, headers: response.headers };
  }
  return { sqlite, call };
}

test('guardian role and child link: only guardians create child profiles and every child has a guardian link', async () => {
  const { sqlite, call } = harness();
  try {
    assert.equal((await call('guardian/children', 'student-a', { displayName: 'Synthetic Child' })).status, 403);
    const created = await call('guardian/children', 'guardian-a', {
      displayName: 'Synthetic Child A',
      learnerUid: 'student-a',
    });
    assert.equal(created.status, 200);
    const childId = created.data.child.id as string;
    const profile = sqlite.prepare('SELECT primary_guardian_uid,learner_uid FROM child_profiles WHERE id=?')
      .get(childId) as { primary_guardian_uid: string; learner_uid: string };
    assert.equal(profile.primary_guardian_uid, 'guardian-a');
    assert.equal(profile.learner_uid, 'student-a');
    const link = sqlite.prepare('SELECT guardian_uid,child_id FROM guardian_children WHERE child_id=?')
      .get(childId) as { guardian_uid: string; child_id: string };
    assert.deepEqual({ guardian_uid: link.guardian_uid, child_id: link.child_id }, { guardian_uid: 'guardian-a', child_id: childId });

    const listA = await call('guardian/children', 'guardian-a');
    assert.equal(listA.status, 200);
    assert.equal(listA.data.children.length, 1);
    assert.equal(listA.data.children[0].displayName, 'Synthetic Child A');
    const listB = await call('guardian/children', 'guardian-b');
    assert.equal(listB.status, 200);
    assert.equal(listB.data.children.length, 0);

    assert.equal((await call('guardian/children', 'guardian-b', {
      displayName: 'Synthetic Duplicate', learnerUid: 'student-a',
    })).status, 409);
    assert.equal((await call('guardian/children', 'guardian-a', {
      displayName: 'Synthetic Bad Link', learnerUid: 'guardian-b',
    })).status, 400);
    assert.equal((await call('guardian/children', 'guardian-a', { displayName: '   ' })).status, 400);
  } finally { sqlite.close(); }
});

test('guardian A cannot read or export guardian B child data or change B consent or deletion', async () => {
  const { sqlite, call } = harness();
  try {
    const childB = (await call('guardian/children', 'guardian-b', {
      displayName: 'Synthetic Child B',
      learnerUid: 'student-b',
    })).data.child.id as string;
    assert.equal((await call('guardian/children/' + childB + '/consent', 'guardian-b', {
      consentTextVersion: 'synthetic-consent-b',
    })).status, 200);
    seedAttempt(sqlite, 'attempt-b', 'student-b', 'synthetic-hash-b');

    const readByA = await call('guardian/children/' + childB, 'guardian-a');
    assert.equal(readByA.status, 404);
    assert.equal(JSON.stringify(readByA.data).includes('Synthetic Child B'), false);

    const exportByA = await call('guardian/children/' + childB + '/export', 'guardian-a');
    assert.equal(exportByA.status, 404);
    assert.equal(JSON.stringify(exportByA.data).includes('synthetic-hash-b'), false);
    assert.equal(JSON.stringify(exportByA.data).includes('Synthetic Child B'), false);

    assert.equal((await call('guardian/children/' + childB + '/consent/withdraw', 'guardian-a', {})).status, 404);
    assert.equal((await call('guardian/children/' + childB + '/consent', 'guardian-a', {
      consentTextVersion: 'synthetic-overwrite',
    })).status, 404);
    assert.equal((await call('guardian/children/' + childB + '/deletion-requests', 'guardian-a', {})).status, 404);

    const consentB = sqlite.prepare("SELECT status,consent_text_version FROM consent_records WHERE child_id=?").get(childB) as {
      status: string; consent_text_version: string;
    };
    assert.deepEqual({ status: consentB.status, consent_text_version: consentB.consent_text_version }, {
      status: 'active', consent_text_version: 'synthetic-consent-b',
    });
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM child_profiles WHERE id=?').get(childB) as { n: number }).n), 1);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM attempts WHERE id=?').get('attempt-b') as { n: number }).n), 1);
  } finally { sqlite.close(); }
});

test('consent records text version and timestamp; withdrawal blocks further collection', async () => {
  const { sqlite, call } = harness();
  try {
    const childId = (await call('guardian/children', 'guardian-a', {
      displayName: 'Synthetic Child A',
      learnerUid: 'student-a',
    })).data.child.id as string;
    const answer = { questionId: 'question-synthetic', attemptId: 'attempt-1', answer: '42', skipped: false };

    const blockedBefore = await call('answers', 'student-a', answer);
    assert.equal(blockedBefore.status, 403);

    const granted = await call('guardian/children/' + childId + '/consent', 'guardian-a', {
      consentTextVersion: 'synthetic-consent-v1',
    });
    assert.equal(granted.status, 200);
    assert.equal(granted.data.consent.consentTextVersion, 'synthetic-consent-v1');
    assert.ok(Number.isFinite(Date.parse(granted.data.consent.grantedAt)));
    const stored = sqlite.prepare('SELECT consent_text_version,status,granted_at FROM consent_records WHERE id=?')
      .get(granted.data.consent.id) as { consent_text_version: string; status: string; granted_at: string };
    assert.deepEqual({ ...stored }, {
      consent_text_version: 'synthetic-consent-v1',
      status: 'active',
      granted_at: granted.data.consent.grantedAt,
    });

    assert.equal((await call('answers', 'student-a', answer)).status, 200);
    const countBeforeWithdraw = Number((sqlite.prepare('SELECT count(*) AS n FROM attempts WHERE uid=?').get('student-a') as { n: number }).n);

    const withdrawn = await call('guardian/children/' + childId + '/consent/withdraw', 'guardian-a', {});
    assert.equal(withdrawn.status, 200);
    assert.equal(withdrawn.data.withdrawn, true);
    assert.ok(Number.isFinite(Date.parse(withdrawn.data.withdrawnAt)));
    const withdrawnRow = sqlite.prepare('SELECT status,withdrawn_at,withdrawn_by FROM consent_records WHERE id=?')
      .get(granted.data.consent.id) as { status: string; withdrawn_at: string; withdrawn_by: string };
    assert.deepEqual({ ...withdrawnRow }, {
      status: 'withdrawn', withdrawn_at: withdrawn.data.withdrawnAt, withdrawn_by: 'guardian-a',
    });
    assert.equal((await call('guardian/children/' + childId + '/consent/withdraw', 'guardian-a', {})).status, 409);

    const blockedAfter = await call('answers', 'student-a', { ...answer, attemptId: 'attempt-2' });
    assert.equal(blockedAfter.status, 403);
    const countAfterWithdraw = Number((sqlite.prepare('SELECT count(*) AS n FROM attempts WHERE uid=?').get('student-a') as { n: number }).n);
    assert.equal(countAfterWithdraw, countBeforeWithdraw);
  } finally { sqlite.close(); }
});

test('guardian export is one JSON download with only their own child rows', async () => {
  const { sqlite, call } = harness();
  try {
    const childA = (await call('guardian/children', 'guardian-a', {
      displayName: 'Synthetic Child A', learnerUid: 'student-a',
    })).data.child.id as string;
    await call('guardian/children/' + childA + '/consent', 'guardian-a', { consentTextVersion: 'synthetic-consent-a' });
    const childB = (await call('guardian/children', 'guardian-b', {
      displayName: 'Synthetic Child B', learnerUid: 'student-b',
    })).data.child.id as string;
    await call('guardian/children/' + childB + '/consent', 'guardian-b', { consentTextVersion: 'synthetic-consent-b' });
    seedAttempt(sqlite, 'attempt-a', 'student-a', 'synthetic-hash-a');
    seedAttempt(sqlite, 'attempt-b', 'student-b', 'synthetic-hash-b');

    const exported = await call('guardian/children/' + childA + '/export', 'guardian-a');
    assert.equal(exported.status, 200);
    assert.match(exported.headers.get('Content-Disposition') ?? '', /^attachment; filename="child-/);
    assert.equal(exported.data.child.id, childA);
    assert.equal(exported.data.child.displayName, 'Synthetic Child A');
    assert.equal(exported.data.consentRecords.length, 1);
    assert.equal(exported.data.consentRecords[0].consent_text_version, 'synthetic-consent-a');
    assert.deepEqual(exported.data.attempts.map((row: any) => row.id), ['attempt-a']);
    assert.deepEqual(exported.data.progress.map((row: any) => row.topic_id), ['topic-synthetic']);
    const serialized = JSON.stringify(exported.data);
    assert.equal(serialized.includes('Synthetic Child B'), false);
    assert.equal(serialized.includes(childB), false);
    assert.equal(serialized.includes('synthetic-hash-b'), false);
    assert.equal(serialized.includes('attempt-b'), false);
  } finally { sqlite.close(); }
});

test('deletion request performs child data deletion and keeps a content-free audit record', async () => {
  const { sqlite, call } = harness();
  try {
    const childId = (await call('guardian/children', 'guardian-a', {
      displayName: 'Synthetic Child A', learnerUid: 'student-a',
    })).data.child.id as string;
    await call('guardian/children/' + childId + '/consent', 'guardian-a', { consentTextVersion: 'synthetic-consent-a' });
    seedAttempt(sqlite, 'attempt-a', 'student-a', 'synthetic-hash-a');

    const deleted = await call('guardian/children/' + childId + '/deletion-requests', 'guardian-a', {});
    assert.equal(deleted.status, 200);
    assert.equal(deleted.data.status, 'completed');
    assert.deepEqual(deleted.data.deleted, {
      childProfileDeleted: 1,
      guardianLinksDeleted: 1,
      consentRecordsDeleted: 1,
      attemptsDeleted: 1,
      progressDeleted: 1,
      learnerAccountDeleted: 1,
    });

    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM child_profiles WHERE id=?').get(childId) as { n: number }).n), 0);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM guardian_children WHERE child_id=?').get(childId) as { n: number }).n), 0);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM consent_records WHERE child_id=?').get(childId) as { n: number }).n), 0);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM attempts WHERE uid=?').get('student-a') as { n: number }).n), 0);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM progress WHERE uid=?').get('student-a') as { n: number }).n), 0);

    const request = sqlite.prepare('SELECT child_id,requested_by,status,requested_at,completed_at FROM deletion_requests WHERE id=?')
      .get(deleted.data.requestId) as { child_id: string | null; requested_by: string; status: string; requested_at: string; completed_at: string };
    assert.equal(request.child_id, null);
    assert.equal(request.requested_by, 'guardian-a');
    assert.equal(request.status, 'completed');
    assert.ok(Number.isFinite(Date.parse(request.requested_at)));
    assert.ok(Number.isFinite(Date.parse(request.completed_at)));

    const audit = sqlite.prepare('SELECT request_id,performed_by,performed_at,details_json FROM deletion_audit WHERE request_id=?')
      .get(deleted.data.requestId) as { request_id: string; performed_by: string; performed_at: string; details_json: string };
    assert.equal(audit.performed_by, 'guardian-a');
    assert.ok(Number.isFinite(Date.parse(audit.performed_at)));
    assert.equal(audit.details_json.includes('Synthetic Child A'), false);
    assert.equal(audit.details_json.includes('synthetic-hash-a'), false);
    assert.equal(audit.details_json.includes(childId), false);
    assert.equal((await call('me', 'student-a')).status, 403);
  } finally { sqlite.close(); }
});

test('administrator can approve a guardian account and guardian cannot use reviewer endpoints', async () => {
  const { sqlite, call } = harness();
  try {
    sqlite.prepare(`INSERT INTO enrollment_requests(uid,email,status,created_at)
      VALUES('guardian-new','guardian@example.test','pending','2026-12-30T00:00:00.000Z')`).run();
    assert.equal((await call('enrollments/guardian-new', 'admin-1', {
      decision: 'approve', role: 'guardian',
    })).status, 200);
    assert.equal((await call('me', 'guardian-new')).data.role, 'guardian');
    assert.equal((await call('review/topic-synthetic?ordinal=0', 'guardian-new')).status, 403);
  } finally { sqlite.close(); }
});
