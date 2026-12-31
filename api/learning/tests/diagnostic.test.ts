import assert from 'node:assert/strict';
import test from 'node:test';
import { restoreDiagnosticItems, selectDiagnosticItems } from '../diagnostic';
import { MemoryQuestionChooser } from '../memory';
import { makeQuestion } from './helpers';
test('session recovery: diagnostic resumes the exact question IDs and order', async () => {
  const first = makeQuestion({ questionId: 'diag_broad', taskVersionId: 'tv_broad', objectiveId: 'p1_number_bonds_10', purpose: 'diagnostic_broad' });
  const second = makeQuestion({ questionId: 'diag_targeted', taskVersionId: 'tv_targeted', objectiveId: 'p2_place_value_1000', purpose: 'diagnostic_targeted' });
  const chooser = new MemoryQuestionChooser([first, second]);
  const refs = [
    { questionId: first.questionId, taskVersionId: first.taskVersionId, objectiveId: first.objectiveId, stage: 'broad' as const },
    { questionId: second.questionId, taskVersionId: second.taskVersionId, objectiveId: second.objectiveId, stage: 'targeted' as const },
  ];
  const restored = await restoreDiagnosticItems(refs, first.level, first.pathway, chooser);
  assert.ok(restored);
  assert.deepEqual(restored.map((task) => task.question.questionId), refs.map((ref) => ref.questionId));
  assert.deepEqual(restored.map((task) => task.stage), ['broad', 'targeted']);
});
test('session recovery: diagnostic refuses a changed task version instead of substituting a question', async () => {
  const question = makeQuestion({ questionId: 'diag_changed', taskVersionId: 'tv_current', objectiveId: 'p1_number_bonds_10', purpose: 'diagnostic_broad' });
  const restored = await restoreDiagnosticItems(
    [{ questionId: question.questionId, taskVersionId: 'deliberately-wrong-version', objectiveId: question.objectiveId, stage: 'broad' }],
    question.level, question.pathway, new MemoryQuestionChooser([question]),
  );
  assert.equal(restored, null);
});
test('session recovery: legacy diagnostic snapshots without exact task references are not restored', async () => {
  const restored = await restoreDiagnosticItems(undefined, 'P5', 'Standard', new MemoryQuestionChooser());
  assert.equal(restored, null);
});
test('diagnostic: an empty question pool returns no diagnostic tasks', () => {
  const empty = selectDiagnosticItems('P6', 'Foundation', {}, 3, { chooser: new MemoryQuestionChooser() });
  assert.equal(empty.length, 0);
});
