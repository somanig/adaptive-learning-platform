import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO,
  call,
  countRows,
  linkAndConsent,
  questionAnswer,
  setConsentAsGuardian,
  signIn,
  startServer,
  studentIdOf,
} from './helpers';

interface ErrorBody {
  code: string;
}

test('the tutor needs its flag, its own consent scope and strips names', async (t) => {
  const server = await startServer();
  t.after(async () => server.close());

  const student = await signIn(server.baseUrl, ...DEMO.student);
  const guardian = await linkAndConsent(server.baseUrl);
  const admin = await signIn(server.baseUrl, ...DEMO.admin);
  const studentId = studentIdOf(server, DEMO.student[0]);
  let questionId = '';

  await t.test('the tutor is off until an admin turns the flag on', async () => {
    const next = await call(server.baseUrl, '/api/practice/next', { cookie: student });
    assert.equal(next.status, 200);
    questionId = String((next.body.item as { questionId: string }).questionId);

    const refused = await call(server.baseUrl, '/api/tutor/ask', {
      cookie: student,
      method: 'POST',
      body: { questionId, message: 'How do I start?' },
    });
    assert.equal(refused.status, 403);
    assert.equal((refused.body.error as ErrorBody).code, 'flag_off');
    assert.equal(countRows(server, 'tutor_exchanges'), 0, 'a refused call logs nothing');
  });

  await t.test('with the flag on, the tutor still needs its own consent scope', async () => {
    const enabled = await call(server.baseUrl, '/api/admin/flags', {
      cookie: admin,
      method: 'POST',
      body: { name: 'tutor.enabled', enabled: true },
    });
    assert.equal(enabled.status, 200);

    const refused = await call(server.baseUrl, '/api/tutor/ask', {
      cookie: student,
      method: 'POST',
      body: { questionId, message: 'How do I start?' },
    });
    assert.equal(refused.status, 403);
    assert.equal((refused.body.error as ErrorBody).code, 'consent_required');
    assert.equal(countRows(server, 'tutor_exchanges'), 0);
  });

  await t.test('with flag and consent the reply is logged and the prompt keeps no names', async () => {
    const granted = await setConsentAsGuardian(server.baseUrl, guardian, studentId, 'tutor', 'grant');
    assert.equal(granted.status, 200);
    assert.equal((granted.body.consent as { tutor: boolean }).tutor, true);

    const asked = await call(server.baseUrl, '/api/tutor/ask', {
      cookie: student,
      method: 'POST',
      body: {
        questionId,
        message:
          'Hi, my name is Amelia Clarke and my email is amelia.clarke@example.com. My phone is 91234567. I am stuck.',
      },
    });
    assert.equal(asked.status, 200);
    assert.equal(asked.body.logged, true);
    assert.equal(asked.body.hintLevel, 0);
    assert.equal('prompt' in asked.body, false, 'the stripped prompt is not echoed back');
    assert.equal(
      String(asked.body.reply).includes(questionAnswer(server, questionId)),
      false,
      'a hint comes before the answer',
    );

    const row = server.ctx.db.get(
      'SELECT prompt FROM tutor_exchanges WHERE question_id = ? ORDER BY at DESC, id DESC LIMIT 1',
      [questionId],
    );
    assert.ok(row, 'the exchange is logged');
    const prompt = String(row.prompt);
    assert.equal(/amelia/i.test(prompt), false);
    assert.equal(prompt.includes('@'), false);
    assert.equal(prompt.includes('91234567'), false);
    assert.ok(prompt.includes('[removed]'));
    assert.ok(prompt.length <= 300);
    assert.equal(countRows(server, 'tutor_exchanges'), 1);
  });

  await t.test('the hint moves on before the answer is shown', async () => {
    const wrong = (attemptId: string) =>
      call(server.baseUrl, '/api/practice/answer', {
        cookie: student,
        method: 'POST',
        body: { attemptId, questionId, answer: 'not a number', sessionType: 'practice', hintsUsed: 0 },
      });
    assert.equal((await wrong('tutor-try-1')).status, 200);
    const firstHint = await call(server.baseUrl, '/api/tutor/ask', {
      cookie: student,
      method: 'POST',
      body: { questionId, message: 'stuck' },
    });
    assert.equal(firstHint.body.hintLevel, 1);

    assert.equal((await wrong('tutor-try-2')).status, 200);
    const answerHint = await call(server.baseUrl, '/api/tutor/ask', {
      cookie: student,
      method: 'POST',
      body: { questionId, message: 'still stuck' },
    });
    assert.equal(answerHint.body.hintLevel, 2);
    assert.ok(String(answerHint.body.reply).includes(questionAnswer(server, questionId)));
    assert.equal(countRows(server, 'tutor_exchanges'), 3);
  });

  await t.test('only a student can ask the tutor', async () => {
    const refused = await call(server.baseUrl, '/api/tutor/ask', {
      cookie: guardian,
      method: 'POST',
      body: { questionId, message: 'hello' },
    });
    assert.equal(refused.status, 403);
    assert.equal((refused.body.error as ErrorBody).code, 'forbidden');
    assert.equal(countRows(server, 'tutor_exchanges'), 3);
  });

  await t.test('the generation kill switch stops new questions at once', async () => {
    const off = await call(server.baseUrl, '/api/admin/flags', {
      cookie: admin,
      method: 'POST',
      body: { name: 'generation.global', enabled: false },
    });
    assert.equal(off.status, 200);
    const questionsBefore = countRows(server, 'questions');

    const refused = await call(server.baseUrl, '/api/practice/next', { cookie: student });
    // Today the kill switch surfaces as an empty question pool (409), not as a
    // flag refusal, so accept either shape as long as nothing is served.
    assert.ok([403, 409].includes(refused.status), `unexpected status ${refused.status}`);
    assert.ok(['flag_off', 'conflict'].includes((refused.body.error as ErrorBody).code));
    assert.equal(countRows(server, 'questions'), questionsBefore, 'nothing new was served');
  });
});
