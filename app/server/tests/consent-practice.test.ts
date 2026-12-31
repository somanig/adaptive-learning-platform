import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO,
  call,
  countRows,
  linkGuardian,
  questionAnswer,
  setConsentAsGuardian,
  signIn,
  startServer,
  studentIdOf,
  userIdOf,
} from './helpers';

interface Gate {
  allowed: boolean;
  reason: string | null;
  title: string;
  nextStep: string;
}

interface Item {
  questionId: string;
  stem: string;
  level: string;
  objectiveId: string;
  sessionType: string;
  mode: string;
}

interface Outcome {
  correct: boolean;
  attemptsOnQuestion: number;
  mastery: { state: string; label: string; confirmed: boolean };
}

test('practice waits for guardian consent and then counts answers', async (t) => {
  const server = await startServer();
  t.after(async () => server.close());

  const student = await signIn(server.baseUrl, ...DEMO.student);
  const studentId = studentIdOf(server, DEMO.student[0]);
  let guardian = '';
  let item: Item;

  await t.test('a child with no link is blocked, with the share code as the next step', async () => {
    const status = await call(server.baseUrl, '/api/student/status', { cookie: student });
    assert.equal(status.status, 200);
    const gate = status.body.gate as Gate;
    assert.equal(gate.allowed, false);
    assert.equal(gate.reason, 'no_link');
    assert.match(gate.nextStep, /FROG-2468/);
    assert.equal(status.body.shareCode, 'FROG-2468');

    const blocked = await call(server.baseUrl, '/api/practice/next', { cookie: student });
    assert.equal(blocked.status, 403);
    assert.equal((blocked.body.error as { code: string }).code, 'consent_required');
    assert.ok(server.handles.monitoring.snapshot().blockedByConsent >= 1);
  });

  await t.test('a linked child with no consent is still blocked', async () => {
    const linked = await linkGuardian(server.baseUrl);
    guardian = linked.cookie;
    assert.equal(linked.studentId, studentId);

    const status = await call(server.baseUrl, '/api/student/status', { cookie: student });
    const gate = status.body.gate as Gate;
    assert.equal(gate.allowed, false);
    assert.equal(gate.reason, 'no_consent');
    assert.equal(status.body.shareCode, null);

    assert.equal((await call(server.baseUrl, '/api/practice/next', { cookie: student })).status, 403);
    assert.equal(countRows(server, 'attempts', 'student_id', studentId), 0);
  });

  await t.test('after consent the child gets a question and a checked answer', async () => {
    const granted = await setConsentAsGuardian(server.baseUrl, guardian, studentId, 'practice', 'grant');
    assert.equal(granted.status, 200);
    assert.deepEqual(granted.body.consent, { practice: true, tutor: false });

    const status = await call(server.baseUrl, '/api/student/status', { cookie: student });
    assert.equal((status.body.gate as Gate).allowed, true);

    const next = await call(server.baseUrl, '/api/practice/next', { cookie: student });
    assert.equal(next.status, 200);
    item = next.body.item as Item;
    assert.equal(item.sessionType, 'practice');
    assert.equal(item.mode, 'generated');
    assert.equal(item.level, 'P6');
    assert.ok(item.stem.length > 0);

    const answered = await call(server.baseUrl, '/api/practice/answer', {
      cookie: student,
      method: 'POST',
      body: {
        attemptId: 'consent-practice-1',
        questionId: item.questionId,
        answer: questionAnswer(server, item.questionId),
        sessionType: 'practice',
        hintsUsed: 0,
      },
    });
    assert.equal(answered.status, 200);
    const outcome = answered.body.outcome as Outcome;
    assert.equal(outcome.correct, true);
    assert.equal(outcome.attemptsOnQuestion, 1);
    assert.equal(outcome.mastery.confirmed, false, 'generated practice never confirms mastery');
    assert.ok(outcome.mastery.label.length > 0);
    assert.equal(countRows(server, 'attempts', 'student_id', studentId), 1);
  });

  await t.test('progress reflects the answer and a replay is not counted twice', async () => {
    const progress = await call(server.baseUrl, '/api/progress', { cookie: student });
    assert.equal(progress.status, 200);
    const items = progress.body.items as Array<{
      objectiveId: string;
      state: string;
      label: string;
      evidenceCount: number;
    }>;
    assert.equal(items.length, 1);
    const [row] = items;
    assert.equal(row.objectiveId, item.objectiveId);
    assert.equal(row.evidenceCount, 1);
    assert.ok(row.label.length > 0);
    assert.equal('rank' in row, false, 'progress carries no ranking');

    const replay = await call(server.baseUrl, '/api/practice/answer', {
      cookie: student,
      method: 'POST',
      body: {
        attemptId: 'consent-practice-1',
        questionId: item.questionId,
        answer: '0',
        sessionType: 'practice',
        hintsUsed: 0,
      },
    });
    assert.equal(replay.status, 200);
    assert.equal((replay.body.outcome as Outcome).correct, true, 'the saved outcome comes back');
    assert.equal(countRows(server, 'attempts', 'student_id', studentId), 1);

    const after = await call(server.baseUrl, '/api/progress', { cookie: student });
    assert.equal((after.body.items as Array<{ evidenceCount: number }>)[0].evidenceCount, 1);
  });

  await t.test("another family's guardian cannot consent, export or delete this child", async () => {
    const other = await signIn(server.baseUrl, ...DEMO.guardianTwo);

    const consent = await setConsentAsGuardian(server.baseUrl, other, studentId, 'tutor', 'grant');
    assert.equal(consent.status, 404);
    const exported = await call(server.baseUrl, '/api/guardian/export', {
      cookie: other,
      method: 'POST',
      body: { studentId },
    });
    assert.equal(exported.status, 404);
    const deleted = await call(server.baseUrl, '/api/guardian/delete', {
      cookie: other,
      method: 'POST',
      body: { studentId, confirm: true },
    });
    assert.equal(deleted.status, 404);

    assert.equal(countRows(server, 'students', 'id', studentId), 1);
    assert.equal(countRows(server, 'attempts', 'student_id', studentId), 1);
    const consentRows = server.ctx.db.all(
      'SELECT guardian_user_id FROM consents WHERE student_id = ?',
      [studentId],
    );
    const realGuardian = userIdOf(server, DEMO.guardian[0]);
    assert.ok(consentRows.length > 0);
    for (const row of consentRows) assert.equal(String(row.guardian_user_id), realGuardian);
  });

  await t.test('withdrawing consent blocks practice again', async () => {
    const withdrawn = await setConsentAsGuardian(
      server.baseUrl,
      guardian,
      studentId,
      'practice',
      'withdraw',
    );
    assert.equal(withdrawn.status, 200);
    assert.deepEqual(withdrawn.body.consent, { practice: false, tutor: false });

    const status = await call(server.baseUrl, '/api/student/status', { cookie: student });
    const gate = status.body.gate as Gate;
    assert.equal(gate.allowed, false);
    assert.equal(gate.reason, 'consent_withdrawn');
    assert.equal((await call(server.baseUrl, '/api/practice/next', { cookie: student })).status, 403);
  });
});
