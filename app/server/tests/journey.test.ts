import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  DEMO,
  call,
  countRows,
  questionAnswer,
  setConsentAsGuardian,
  signIn,
  startServerWith,
  studentIdOf,
  userIdOf,
} from './helpers';

interface Gate {
  allowed: boolean;
  reason: string | null;
}

interface ProgressRow {
  objectiveId: string;
  state: string;
  label: string;
  evidenceCount: number;
}

interface ChildSummary {
  studentId: string;
  consent: { practice: boolean };
  progress: ProgressRow[];
}

/** One family journey, start to finish, on a database of its own in a temp folder. */
test('a family journey on a fresh temp database', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'medhora-journey-'));
  const dbPath = path.join(dir, 'journey.sqlite');
  const clock = (): Date => new Date('2026-03-02T09:00:00.000Z');
  const server = await startServerWith({ dbPath, clock });
  t.after(async () => {
    await server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  assert.ok(fs.existsSync(dbPath), 'the journey runs on its own database file');

  const studentId = studentIdOf(server, DEMO.student[0]);
  const studentUserId = userIdOf(server, DEMO.student[0]);
  const student = await signIn(server.baseUrl, ...DEMO.student);
  const guardian = await signIn(server.baseUrl, ...DEMO.guardian);
  let practiceItem = '';
  let objectiveId = '';

  await t.test('the child is blocked before a grown-up links the account', async () => {
    const status = await call(server.baseUrl, '/api/student/status', { cookie: student });
    assert.equal(status.status, 200);
    const gate = status.body.gate as Gate;
    assert.equal(gate.allowed, false);
    assert.equal(gate.reason, 'no_link');
    assert.equal(status.body.shareCode, 'FROG-2468');

    const blocked = await call(server.baseUrl, '/api/practice/next', { cookie: student });
    assert.equal(blocked.status, 403);
    assert.equal((blocked.body.error as { code: string }).code, 'consent_required');
    assert.equal(countRows(server, 'attempts', 'student_id', studentId), 0);
  });

  await t.test('the guardian links the child with the share code', async () => {
    const linked = await call(server.baseUrl, '/api/guardian/link', {
      cookie: guardian,
      method: 'POST',
      body: { code: 'FROG-2468' },
    });
    assert.equal(linked.status, 200);
    assert.equal(linked.body.studentId, studentId);
    const children = linked.body.children as ChildSummary[];
    assert.equal(children.length, 1);
    assert.equal(children[0].studentId, studentId);
    assert.equal(children[0].consent.practice, false);

    const status = await call(server.baseUrl, '/api/student/status', { cookie: student });
    assert.equal((status.body.gate as Gate).reason, 'no_consent');
    assert.equal((await call(server.baseUrl, '/api/practice/next', { cookie: student })).status, 403);
  });

  await t.test('the guardian grants consent and practice opens', async () => {
    const granted = await setConsentAsGuardian(server.baseUrl, guardian, studentId, 'practice', 'grant');
    assert.equal(granted.status, 200);

    const status = await call(server.baseUrl, '/api/student/status', { cookie: student });
    assert.equal((status.body.gate as Gate).allowed, true);

    const next = await call(server.baseUrl, '/api/practice/next', { cookie: student });
    assert.equal(next.status, 200);
    const item = next.body.item as {
      questionId: string;
      stem: string;
      level: string;
      objectiveId: string;
      mode: string;
    };
    assert.equal(item.level, 'P6');
    assert.equal(item.mode, 'generated');
    assert.ok(item.stem.length > 0);
    practiceItem = item.questionId;
    objectiveId = item.objectiveId;
  });

  await t.test('the child answers a practice question and a released check', async () => {
    const answered = await call(server.baseUrl, '/api/practice/answer', {
      cookie: student,
      method: 'POST',
      body: {
        attemptId: 'journey-practice-1',
        questionId: practiceItem,
        answer: questionAnswer(server, practiceItem),
        sessionType: 'practice',
        hintsUsed: 0,
      },
    });
    assert.equal(answered.status, 200);
    const outcome = answered.body.outcome as { correct: boolean; mastery: { confirmed: boolean } };
    assert.equal(outcome.correct, true);
    assert.equal(outcome.mastery.confirmed, false, 'generated practice never confirms mastery');

    const check = await call(server.baseUrl, '/api/practice/next?session=check', { cookie: student });
    assert.equal(check.status, 200);
    const checkItem = check.body.item as {
      questionId: string;
      mode: string;
      sessionType: string;
      objectiveId: string;
    };
    assert.equal(checkItem.mode, 'bank');
    assert.equal(checkItem.sessionType, 'check');
    assert.equal(checkItem.objectiveId, objectiveId);

    const checked = await call(server.baseUrl, '/api/practice/answer', {
      cookie: student,
      method: 'POST',
      body: {
        attemptId: 'journey-check-1',
        questionId: checkItem.questionId,
        answer: questionAnswer(server, checkItem.questionId),
        sessionType: 'check',
        hintsUsed: 0,
      },
    });
    assert.equal(checked.status, 200);
    assert.equal((checked.body.outcome as { correct: boolean }).correct, true);
    assert.equal(countRows(server, 'attempts', 'student_id', studentId), 2);
  });

  await t.test('progress and the guardian report show the same work', async () => {
    const progress = await call(server.baseUrl, '/api/progress', { cookie: student });
    assert.equal(progress.status, 200);
    const items = progress.body.items as ProgressRow[];
    assert.equal(items.length, 1);
    const [row] = items;
    assert.equal(row.objectiveId, objectiveId);
    assert.equal(row.evidenceCount, 2);
    assert.ok(row.label.length > 0);
    assert.ok(Array.isArray(progress.body.comeBackTo));

    const children = await call(server.baseUrl, '/api/guardian/children', { cookie: guardian });
    assert.equal(children.status, 200);
    const child = (children.body.children as ChildSummary[])[0];
    assert.equal(child.studentId, studentId);
    assert.equal(child.progress.length, 1);
    assert.equal(child.progress[0].evidenceCount, 2);
  });

  await t.test('the guardian exports the child data as one document', async () => {
    const exported = await call(server.baseUrl, '/api/guardian/export', {
      cookie: guardian,
      method: 'POST',
      body: { studentId },
    });
    assert.equal(exported.status, 200);
    const document = exported.body as {
      child: { studentId: string };
      attempts: unknown[];
      consents: unknown[];
      mastery: unknown[];
      dataRequests: Array<{ type: string; status: string }>;
    };
    assert.equal(document.child.studentId, studentId);
    assert.equal(document.attempts.length, 2);
    assert.ok(document.consents.length >= 1);
    assert.equal(document.mastery.length, 1);
    assert.ok(Array.isArray(document.dataRequests));

    // The document lists the requests logged before it was built, so a second
    // export shows the first one as a completed export request.
    const second = await call(server.baseUrl, '/api/guardian/export', {
      cookie: guardian,
      method: 'POST',
      body: { studentId },
    });
    assert.equal(second.status, 200);
    const requests = (second.body as { dataRequests: Array<{ type: string; status: string }> })
      .dataRequests;
    assert.equal(requests.length, 1);
    assert.equal(requests[0].type, 'export');
    assert.equal(requests[0].status, 'completed');
  });

  await t.test('delete needs confirmation, then clears every store', async () => {
    const unconfirmed = await call(server.baseUrl, '/api/guardian/delete', {
      cookie: guardian,
      method: 'POST',
      body: { studentId },
    });
    assert.equal(unconfirmed.status, 400);
    assert.equal(countRows(server, 'students', 'id', studentId), 1, 'nothing is deleted yet');

    const deleted = await call(server.baseUrl, '/api/guardian/delete', {
      cookie: guardian,
      method: 'POST',
      body: { studentId, confirm: true },
    });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.deleted, true);

    assert.equal(countRows(server, 'students', 'id', studentId), 0);
    assert.equal(countRows(server, 'users', 'id', studentUserId), 0);
    for (const table of [
      'attempts',
      'mastery',
      'consents',
      'guardian_links',
      'link_codes',
      'tutor_exchanges',
      'data_requests',
    ]) {
      assert.equal(countRows(server, table, 'student_id', studentId), 0, `${table} still holds the child`);
    }
    assert.equal((await call(server.baseUrl, '/api/student/status', { cookie: student })).status, 401);

    const children = await call(server.baseUrl, '/api/guardian/children', { cookie: guardian });
    assert.deepEqual(children.body.children, []);
  });

  await t.test('one audit line is left and it names no child', async () => {
    const lines = server.ctx.db.all(
      "SELECT actor, action, target FROM audit_log WHERE action = 'student.deleted'",
    );
    assert.equal(lines.length, 1);
    assert.match(String(lines[0].target), /^ref-[0-9a-f]{12}$/);

    const raw = JSON.stringify(server.ctx.db.all('SELECT actor, action, target FROM audit_log'));
    assert.equal(raw.includes(studentId), false);
    assert.equal(raw.includes(studentUserId), false);
    assert.equal(raw.includes('Learner One'), false);
    assert.equal(raw.includes('@'), false);
  });
});
