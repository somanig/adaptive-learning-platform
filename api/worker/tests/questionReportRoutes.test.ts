import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { QuestionReport } from '../../content';
import { createTestApp, requestJson, VALID_TOKEN } from './helpers';

const BODY = { itemId: 'item-synthetic-1', reason: 'wrong_answer' };

const SEEDED_REPORT: QuestionReport = {
  id: 'synthetic-report-id',
  itemId: 'item-synthetic-1',
  objectiveId: null,
  reason: 'wrong_answer',
  status: 'open',
  at: '2026-01-01T00:00:00.000Z',
};

describe('api worker question report routes', () => {
  it('refuses a report without a sign-in', async () => {
    const { app } = createTestApp();
    const response = await app.fetch(requestJson('/api/report', 'POST', null, BODY));
    assert.equal(response.status, 401);
  });

  it('refuses a report from a guardian', async () => {
    const { app, content } = createTestApp({ subject: 'guardian-a' });
    const response = await app.fetch(requestJson('/api/report', 'POST', VALID_TOKEN, BODY));
    assert.equal(response.status, 403);
    assert.equal((await content.listQuestionReports()).length, 0);
  });

  it('puts the report in the queue once with the item id and reason', async () => {
    const { app, content } = createTestApp({ subject: 'student-a' });
    const response = await app.fetch(requestJson('/api/report', 'POST', VALID_TOKEN, BODY));
    assert.equal(response.status, 201);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const body = await response.json() as { duplicate: boolean; report: QuestionReport };
    assert.equal(body.duplicate, false);
    assert.equal(body.report.itemId, 'item-synthetic-1');
    assert.equal(body.report.reason, 'wrong_answer');
    assert.deepEqual(Object.keys(body.report).sort(), [
      'at',
      'id',
      'itemId',
      'objectiveId',
      'reason',
      'status',
    ]);
    assert.equal((await content.listQuestionReports()).length, 1);
  });

  it('answers a duplicate as already reported without adding a second entry', async () => {
    const { app, content } = createTestApp({ subject: 'student-a' });
    const first = await app.fetch(requestJson('/api/report', 'POST', VALID_TOKEN, BODY));
    const second = await app.fetch(
      requestJson('/api/report', 'POST', VALID_TOKEN, { ...BODY, reason: 'unclear_question' }),
    );
    assert.equal(first.status, 201);
    assert.equal(second.status, 200);
    const body = await second.json() as { duplicate: boolean; report: QuestionReport };
    assert.equal(body.duplicate, true);
    assert.equal(body.report.reason, 'wrong_answer');
    assert.equal((await content.listQuestionReports()).length, 1);
  });

  it('rate limits reports on the tighter report bucket', async () => {
    const { app } = createTestApp({
      subject: 'student-a',
      rules: { report: { limit: 1, windowMs: 60_000 } },
    });
    const first = await app.fetch(requestJson('/api/report', 'POST', VALID_TOKEN, BODY));
    const second = await app.fetch(
      requestJson('/api/report', 'POST', VALID_TOKEN, { itemId: 'item-synthetic-2', reason: 'unclear_question' }),
    );
    assert.equal(first.status, 201);
    assert.equal(second.status, 429);
    assert.equal(second.headers.get('Retry-After'), '60');
    assert.deepEqual(await second.json(), {
      error: 'rate_limited',
      message: 'Too many requests. Please try again later.',
    });
  });

  it('refuses an unknown reason, a missing item and free text', async () => {
    const { app } = createTestApp({ subject: 'student-a' });
    const unknownReason = await app.fetch(
      requestJson('/api/report', 'POST', VALID_TOKEN, { itemId: 'item-synthetic-1', reason: 'custom' }),
    );
    const missingItem = await app.fetch(
      requestJson('/api/report', 'POST', VALID_TOKEN, { reason: 'wrong_answer' }),
    );
    const freeText = await app.fetch(
      requestJson('/api/report', 'POST', VALID_TOKEN, { ...BODY, comment: 'my own words' }),
    );
    assert.equal(unknownReason.status, 400);
    assert.equal(missingItem.status, 400);
    assert.equal(freeText.status, 400);
  });

  it('shows the queue only to an administrator and carries no child data', async () => {
    const student = createTestApp({ subject: 'student-a' });
    const studentReply = await student.app.fetch(requestJson('/api/report', 'GET', VALID_TOKEN));
    assert.equal(studentReply.status, 403);

    const admin = createTestApp({ subject: 'admin-a' });
    await admin.content.putQuestionReportIfAbsent(SEEDED_REPORT);
    const response = await admin.app.fetch(requestJson('/api/report', 'GET', VALID_TOKEN));
    assert.equal(response.status, 200);
    const body = await response.json() as { reports: QuestionReport[] };
    assert.equal(body.reports.length, 1);
    assert.deepEqual(body.reports[0], SEEDED_REPORT);
    const text = JSON.stringify(body);
    for (const forbidden of ['student-a', 'learnerId', '"uid"', '"name"', '"email"', '"age"', '"response"']) {
      assert.equal(text.includes(forbidden), false, `${forbidden} leaked into the queue`);
    }
  });

  it('writes one audit line per report request without the body', async () => {
    const { app, shared } = createTestApp({ subject: 'student-a' });
    await app.fetch(requestJson('/api/report', 'POST', VALID_TOKEN, BODY));
    const lines = await shared.listAudit(100);
    assert.equal(lines.length, 1);
    assert.equal(lines[0]?.target, 'report.create');
    assert.equal(lines[0]?.actor, 'student-a');
    assert.equal(JSON.stringify(lines[0]).includes('wrong_answer'), false);
  });
});
