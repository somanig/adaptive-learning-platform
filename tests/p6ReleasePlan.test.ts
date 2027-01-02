import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../src/data/mathTopicCatalog';
import { buildP6ReleaseReadiness } from '../scripts/p6ReleaseReadiness';

const PLAN_PATH = 'docs/tasks/TASK-073-P6-RELEASE-PLAN.md';
const PLAN = readFileSync(join(process.cwd(), PLAN_PATH), 'utf8');
const readiness = buildP6ReleaseReadiness();

function planRows(): string[][] {
  return PLAN.split('\n')
    .filter((line) => /^\| \d+ \| `sg-math-/.test(line))
    .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim().replaceAll('`', '')));
}

describe('the P6 release plan covers every topic in the queue', () => {
  it('lists all 23 catalog topics once, in catalog order', () => {
    const expected = SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG
      .filter((topic) => topic.grade === 'P6' && topic.scope === 'moe_official')
      .map((topic) => topic.id);
    assert.equal(expected.length, 23, 'the P6 official catalog changed size');

    const rows = planRows();
    assert.deepEqual(rows.map((row) => row[1]), expected, `${PLAN_PATH}: topic list or order differs from the catalog`);
  });

  it('gives every topic the pathway, MOE topic and draft count the repository holds', () => {
    const byId = new Map(readiness.topics.map((topic) => [topic.topicId, topic]));
    for (const [index, row] of planRows().entries()) {
      const [order, topicId, pathway, officialTopicId, questions] = row as [string, string, string, string, string];
      const topic = byId.get(topicId);
      assert.ok(topic !== undefined, `${PLAN_PATH}: ${topicId} is not in the queue`);
      assert.equal(order, String(index + 1), `${PLAN_PATH}: ${topicId} has the wrong order number`);
      assert.equal(pathway, topic.pathway, `${PLAN_PATH}: ${topicId} lists the wrong pathway`);
      assert.equal(officialTopicId, topic.officialTopicId, `${PLAN_PATH}: ${topicId} lists the wrong MOE topic`);
      assert.equal(questions, String(topic.draftQuestions), `${PLAN_PATH}: ${topicId} lists the wrong draft count`);
    }
  });

  it('states the totals the drafts and the static manifest actually hold', () => {
    const summary = readiness.summary;
    assert.equal(summary.topics, 23);
    assert.equal(summary.topicsWithSource, 23);
    assert.equal(summary.topicsWithoutSource, 0);
    assert.equal(summary.draftBatches, 230);
    assert.equal(summary.draftQuestions, 8800);
    assert.equal(summary.legacyBatchTopics, 8);
    assert.equal(summary.directBatchTopics, 15);
    assert.equal(summary.staticApproved, 0);
    assert.equal(summary.staticTechnicalPreview, 8);
    assert.equal(summary.staticBlocked, 15);

    for (const fact of [
      '230 batches, 8,800 draft questions',
      '8 topics have legacy batches of 80 questions per level',
      '15 topics have direct batches of 16 questions per level',
    ]) {
      assert.ok(PLAN.includes(fact), `${PLAN_PATH}: missing the stated total "${fact}"`);
    }
  });

  it('names the routes the reviewer and the administrator use', () => {
    for (const route of [
      'GET /api/release-gates',
      'GET /api/signoff-queue/:topicId',
      'POST /api/signoff/:topicId/:questionId',
      'POST /api/signoff-batch/:topicId',
      'GET /api/release-gate/:topicId',
      'POST /api/release/:topicId',
      'POST /api/withdraw/:topicId',
    ]) {
      assert.ok(PLAN.includes(route), `${PLAN_PATH}: missing route ${route}`);
    }
  });

  it('keeps the plan read-only: it records no sign-off and no release', () => {
    assert.ok(PLAN.includes('does not create a sign-off, a release, a withdrawal or a review event'));
  });
});
