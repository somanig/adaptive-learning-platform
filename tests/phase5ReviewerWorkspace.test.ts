import test from 'node:test';
import assert from 'node:assert/strict';
import { buildQuestionBankAdminQuery, filterQuestionBankAdminRecords } from '../src/lib/questionBankAdmin';

test('reviewer inventory query is privileged, bounded and carries selected server filters', () => {
  const query = new URLSearchParams(buildQuestionBankAdminQuery({
    cohort: 'P5_Standard',
    purpose: 'transfer',
    publicationStatus: 'unpublished_draft',
    approvalStatus: 'changes_requested',
  }, 'question-050'));
  assert.equal(query.get('includeUnpublished'), 'true');
  assert.equal(query.get('limit'), '50');
  assert.equal(query.get('cohort'), 'P5_Standard');
  assert.equal(query.get('purpose'), 'transfer');
  assert.equal(query.get('publicationStatus'), 'unpublished_draft');
  assert.equal(query.get('approvalStatus'), 'changes_requested');
  assert.equal(query.get('cursor'), 'question-050');
});

test('all filters omitted means reviewer can inspect all publication and approval states', () => {
  const query = new URLSearchParams(buildQuestionBankAdminQuery({
    cohort: 'all', purpose: 'all', publicationStatus: 'all', approvalStatus: 'all',
  }));
  assert.equal(query.get('includeUnpublished'), 'true');
  assert.equal(query.get('cohort'), null);
  assert.equal(query.get('publicationStatus'), null);
  assert.equal(query.get('approvalStatus'), null);
});

test('local search covers question ID, objective, topic, prompt and lifecycle', () => {
  const records = [
    { questionId: 'q-1', objectiveId: 'obj-fractions', topic: 'Fractions', stem: 'Compare the fractions', approvalStatus: 'draft' },
    { questionId: 'q-2', objectiveId: 'obj-ratio', topic: 'Ratio', stem: 'Find the ratio', approvalStatus: 'validated' },
  ];
  assert.deepEqual(filterQuestionBankAdminRecords(records, 'fractions'), [records[0]]);
  assert.deepEqual(filterQuestionBankAdminRecords(records, 'validated'), [records[1]]);
  assert.equal(filterQuestionBankAdminRecords(records, 'nothing').length, 0);
});
