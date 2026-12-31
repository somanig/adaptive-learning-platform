import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO, call, countRows, signIn, startServer, userIdOf } from './helpers';

interface QueueItem {
  questionId: string;
  stem: string;
  status: string;
  signedOff: boolean;
}

test('the reviewer queue, sign-off and role boundaries', async (t) => {
  const server = await startServer();
  t.after(async () => server.close());

  const reviewer = await signIn(server.baseUrl, ...DEMO.reviewer);
  const reviewerId = userIdOf(server, DEMO.reviewer[0]);
  let studentCookie = '';
  const student = async (): Promise<string> => {
    if (!studentCookie) studentCookie = await signIn(server.baseUrl, ...DEMO.studentTwo);
    return studentCookie;
  };
  let signedOffId = '';

  await t.test('the queue pages through draft bank questions only', async () => {
    const first = await call(server.baseUrl, '/api/review/queue?limit=3', { cookie: reviewer });
    assert.equal(first.status, 200);
    const items = first.body.items as QueueItem[];
    assert.equal(items.length, 3);
    assert.equal(typeof first.body.nextCursor, 'string');
    for (const item of items) {
      assert.ok(['draft', 'in_review'].includes(item.status));
      assert.equal(item.signedOff, false);
      assert.equal('studentId' in item, false);
      assert.equal('givenAnswer' in item, false);
    }

    const cursor = encodeURIComponent(String(first.body.nextCursor));
    const second = await call(server.baseUrl, `/api/review/queue?limit=3&cursor=${cursor}`, {
      cookie: reviewer,
    });
    const next = second.body.items as QueueItem[];
    assert.ok(next.length >= 1, 'the second page has the rest of the seeded drafts');
    const seen = new Set(items.map((item) => item.questionId));
    for (const item of next) assert.equal(seen.has(item.questionId), false);
    signedOffId = items[0].questionId;
  });

  await t.test('one sign-off records the reviewer, the decision and the time', async () => {
    const decision = await call(server.baseUrl, '/api/review/decision', {
      cookie: reviewer,
      method: 'POST',
      body: { questionId: signedOffId, decision: 'approved', note: 'Checked by hand.' },
    });
    assert.equal(decision.status, 200);
    assert.equal(decision.body.decision, 'approved');

    const row = server.ctx.db.get(
      'SELECT reviewer_user_id, decision, at, note FROM review_decisions WHERE question_id = ?',
      [signedOffId],
    );
    assert.ok(row, 'the decision is stored');
    assert.equal(String(row.reviewer_user_id), reviewerId);
    assert.equal(String(row.decision), 'approved');
    assert.equal(String(row.note), 'Checked by hand.');
    assert.ok(Date.parse(String(row.at)) > 0, 'the decision carries a time');
    const audit = server.ctx.db.get(
      "SELECT target FROM audit_log WHERE action = 'question.approved' AND target = ?",
      [signedOffId],
    );
    assert.ok(audit, 'the decision is audited');

    const again = await call(server.baseUrl, '/api/review/decision', {
      cookie: reviewer,
      method: 'POST',
      body: { questionId: signedOffId, decision: 'rejected' },
    });
    assert.equal(again.status, 409);
    assert.equal((again.body.error as { code: string }).code, 'conflict');
    assert.equal(countRows(server, 'review_decisions', 'question_id', signedOffId), 1);

    const queue = await call(server.baseUrl, '/api/review/queue?limit=50', { cookie: reviewer });
    const stillQueued = (queue.body.items as QueueItem[]).some(
      (item) => item.questionId === signedOffId,
    );
    assert.equal(stillQueued, false, 'a signed-off question leaves the queue');
  });

  await t.test('release is refused while bank questions still need sign-off', async () => {
    const release = await call(server.baseUrl, '/api/review/release', {
      cookie: reviewer,
      method: 'POST',
      body: { objectiveId: 'obj_p6_fr_02' },
    });
    assert.equal(release.status, 409);
    assert.match(String((release.body.error as { message: string }).message), /sign-off/);
    assert.equal(countRows(server, 'releases', 'target_id', 'obj_p6_fr_02'), 0);
  });

  await t.test('samples come from logged generated items, with no child data', async () => {
    const next = await call(server.baseUrl, '/api/practice/next', { cookie: await student() });
    assert.equal(next.status, 200);

    const samples = await call(server.baseUrl, '/api/review/samples', { cookie: reviewer });
    assert.equal(samples.status, 200);
    const items = samples.body.items as Array<{
      questionId: string;
      templateName: string | null;
      templateVersion: string | null;
      params: string;
      servedCount: number;
    }>;
    assert.ok(items.length >= 1);
    const [sample] = items;
    assert.ok(sample.templateName, 'a sample names the template it came from');
    assert.ok(sample.templateVersion);
    const params = JSON.parse(sample.params) as { seed: number; difficulty: number };
    assert.equal(typeof params.seed, 'number');
    assert.ok(sample.servedCount >= 1);
    assert.equal('studentId' in sample, false);
  });

  await t.test('a report reaches the reviewer once and carries no child data', async () => {
    const cookie = await student();
    const next = await call(server.baseUrl, '/api/practice/next', { cookie });
    const questionId = String((next.body.item as { questionId: string }).questionId);

    const report = await call(server.baseUrl, '/api/reports', {
      cookie,
      method: 'POST',
      body: { questionId, reason: 'unclear_question' },
    });
    assert.equal(report.status, 200);
    assert.equal(report.body.created, true);
    const repeat = await call(server.baseUrl, '/api/reports', {
      cookie,
      method: 'POST',
      body: { questionId, reason: 'unclear_question' },
    });
    assert.equal(repeat.body.created, false, 'the same child and question is not queued twice a day');

    const queue = await call(server.baseUrl, '/api/review/reports', { cookie: reviewer });
    assert.equal(queue.status, 200);
    const items = queue.body.items as Array<Record<string, unknown>>;
    assert.equal(items.length, 1);
    assert.equal(items[0].questionId, questionId);
    assert.equal(items[0].reason, 'unclear_question');
    assert.equal('studentId' in items[0], false);
    assert.equal(JSON.stringify(items).includes(DEMO.studentTwo[0]), false);
  });

  await t.test('students and guardians are refused and a reviewer cannot use admin routes', async () => {
    const cookie = await student();
    const guardian = await signIn(server.baseUrl, ...DEMO.guardian);

    for (const refused of [cookie, guardian]) {
      assert.equal((await call(server.baseUrl, '/api/review/queue', { cookie: refused })).status, 403);
      assert.equal(
        (
          await call(server.baseUrl, '/api/review/decision', {
            cookie: refused,
            method: 'POST',
            body: { questionId: signedOffId, decision: 'rejected' },
          })
        ).status,
        403,
      );
      assert.equal(
        (await call(server.baseUrl, '/api/review/reports', { cookie: refused })).status,
        403,
      );
    }

    assert.equal((await call(server.baseUrl, '/api/admin/users', { cookie: reviewer })).status, 403);
    assert.equal(
      (await call(server.baseUrl, '/api/admin/dashboard', { cookie: reviewer })).status,
      403,
    );
    assert.equal(
      (
        await call(server.baseUrl, '/api/admin/flags', {
          cookie: reviewer,
          method: 'POST',
          body: { name: 'tutor.enabled', enabled: true },
        })
      ).status,
      403,
    );
    assert.equal(countRows(server, 'review_decisions', 'question_id', signedOffId), 1);
  });
});
