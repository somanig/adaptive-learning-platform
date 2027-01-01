import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryContentStore } from '../memory';
import {
  listQuestionReportsForReview,
  QUESTION_REPORT_REASONS,
  QuestionReportInputError,
  questionReportId,
  submitQuestionReport,
} from '../questionReports';

const AT = new Date('2026-01-06T10:00:00.000Z');
const NEXT_DAY = new Date('2026-01-07T09:00:00.000Z');

function input(overrides: Partial<Parameters<typeof submitQuestionReport>[1]> = {}) {
  return {
    learnerId: 'student-a',
    itemId: 'item-synthetic-1',
    reason: 'wrong_answer' as const,
    at: AT,
    ...overrides,
  };
}

describe('question reports', () => {
  it('puts one report in the reviewer queue with the item id and reason', async () => {
    const store = new MemoryContentStore();
    const result = await submitQuestionReport(store, input({ objectiveId: 'objective-synthetic-1' }));

    assert.equal(result.duplicate, false);
    assert.equal(result.report.itemId, 'item-synthetic-1');
    assert.equal(result.report.objectiveId, 'objective-synthetic-1');
    assert.equal(result.report.reason, 'wrong_answer');
    assert.equal(result.report.status, 'open');
    assert.equal(result.report.at, AT.toISOString());

    const queue = await listQuestionReportsForReview(store);
    assert.equal(queue.length, 1);
    assert.deepEqual(queue[0], result.report);
  });

  it('ignores a duplicate report for the same child, item and day', async () => {
    const store = new MemoryContentStore();
    const first = await submitQuestionReport(store, input());
    const second = await submitQuestionReport(
      store,
      input({ reason: 'unclear_question', at: new Date('2026-01-06T18:00:00.000Z') }),
    );

    assert.equal(second.duplicate, true);
    assert.equal(second.report.id, first.report.id);
    assert.equal(second.report.reason, 'wrong_answer');
    assert.equal(second.report.at, AT.toISOString());
    assert.equal((await listQuestionReportsForReview(store)).length, 1);
  });

  it('allows a new report on the next day and from another child', async () => {
    const store = new MemoryContentStore();
    await submitQuestionReport(store, input());
    await submitQuestionReport(store, input({ at: NEXT_DAY }));
    await submitQuestionReport(store, input({ learnerId: 'student-b' }));

    assert.equal((await listQuestionReportsForReview(store)).length, 3);
  });

  it('accepts only the fixed reason list', async () => {
    const store = new MemoryContentStore();
    assert.deepEqual(QUESTION_REPORT_REASONS, [
      'wrong_answer',
      'unclear_question',
      'typo_or_broken',
      'not_the_topic',
      'unsafe_or_unkind',
    ]);
    for (const reason of QUESTION_REPORT_REASONS) {
      const result = await submitQuestionReport(
        store,
        input({ itemId: `item-${reason}`, reason }),
      );
      assert.equal(result.report.reason, reason);
    }
    await assert.rejects(
      submitQuestionReport(store, input({ reason: 'my own words' })),
      QuestionReportInputError,
    );
  });

  it('refuses an item id or objective id that is not a safe identifier', async () => {
    const store = new MemoryContentStore();
    for (const itemId of ['', ' ', 'item with spaces', 'item/../other', 'x'.repeat(129)]) {
      await assert.rejects(
        submitQuestionReport(store, input({ itemId })),
        QuestionReportInputError,
      );
    }
    await assert.rejects(
      submitQuestionReport(store, input({ objectiveId: 'not a safe id' })),
      QuestionReportInputError,
    );
  });

  it('keys the report by a one-way hash, not the learner id', () => {
    const id = questionReportId('student-a', 'item-synthetic-1', AT);
    assert.match(id, /^[0-9a-f]{64}$/);
    assert.equal(id.includes('student-a'), false);
    assert.equal(id, questionReportId('student-a', 'item-synthetic-1', new Date('2026-01-06T23:59:59.000Z')));
    assert.notEqual(id, questionReportId('student-a', 'item-synthetic-1', NEXT_DAY));
  });

  it('keeps child data out of every queue entry', async () => {
    const store = new MemoryContentStore();
    await submitQuestionReport(store, input({ learnerId: 'student-a' }));
    const queue = await listQuestionReportsForReview(store);
    const entry = queue[0];
    assert.ok(entry);

    assert.deepEqual(Object.keys(entry).sort(), [
      'at',
      'id',
      'itemId',
      'objectiveId',
      'reason',
      'status',
    ]);
    const text = JSON.stringify(queue);
    const forbidden = ['student-a', 'learnerId', '"uid"', '"name"', '"email"', '"age"', '"answer"', '"response"'];
    for (const value of forbidden) {
      assert.equal(text.includes(value), false, `${value} leaked into the queue`);
    }
  });

  it('lists the newest report first', async () => {
    const store = new MemoryContentStore();
    await submitQuestionReport(store, input({ itemId: 'item-older', at: new Date('2026-01-05T10:00:00.000Z') }));
    await submitQuestionReport(store, input({ itemId: 'item-newer', at: new Date('2026-01-06T10:00:00.000Z') }));
    const queue = await listQuestionReportsForReview(store);
    assert.deepEqual(queue.map((report) => report.itemId), ['item-newer', 'item-older']);
  });
});
