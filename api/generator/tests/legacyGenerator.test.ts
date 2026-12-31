import assert from 'node:assert/strict';
import test from 'node:test';
import p1 from '../../../medhora/data/curriculum-p1.json';
import p2 from '../../../medhora/data/curriculum-p2.json';
import p3 from '../../../medhora/data/curriculum-p3.json';
import p4 from '../../../medhora/data/curriculum-p4.json';
import p5s from '../../../medhora/data/curriculum-p5-standard.json';
import p5f from '../../../medhora/data/curriculum-p5-foundation.json';
import p6 from '../../../medhora/data/curriculum-p6.json';
import { checkAnswer } from '../legacy/types';
import { generateLegacyQuestion } from '../legacy/router';
import type { CurriculumRow } from '../legacy/types';

const rows = [...p1, ...p2, ...p3, ...p4, ...p5s, ...p5f, ...p6] as CurriculumRow[];

test('prototype port produces ten valid checkable questions for every curriculum row', () => {
  const uncovered: string[] = [];
  let generated = 0;
  for (const row of rows) {
    for (let sample = 0; sample < 10; sample += 1) {
      const question = generateLegacyQuestion(row, sample + row.objective_code.length * 1009);
      if (question === null) {
        uncovered.push(`P${row.level} ${row.pathway} ${row.objective_code} - ${row.topic}`);
        continue;
      }
      generated += 1;
      assert.ok(question.text.trim().length > 0);
      assert.ok(['easy', 'medium', 'hard'].includes(question.difficulty));
      assert.ok(question.steps.length >= 2);
      assert.ok(question.steps.length <= 4);
      assert.equal(checkAnswer(question, question.answer), true);
      if (question.format === 'multiple_choice') {
        assert.ok(question.choices);
        assert.ok(question.choices.includes(question.answer));
        assert.ok(question.choices.length >= 2);
      }
    }
  }
  assert.equal(rows.length, 288);
  assert.deepEqual(uncovered, []);
  assert.equal(generated, rows.length * 10);
});

test('prototype port generates solve-for-x questions for every P6 Standard Algebra objective', () => {
  const algebraRows = rows.filter((row) => row.level === 6 && row.pathway === 'standard' && row.topic === 'Algebra');
  assert.ok(algebraRows.length > 0);
  for (const row of algebraRows) {
    for (let sample = 0; sample < 10; sample += 1) {
      const question = generateLegacyQuestion(row, sample + 100);
      assert.ok(question);
      assert.match(question.text, /solve for x/i);
      assert.match(question.text, /\bx\b/i);
      assert.equal(checkAnswer(question, question.answer), true);
    }
  }
});

test('prototype port uses chart or table reading questions for graph and table topics', () => {
  const graphRows = rows.filter((row) => row.content_strand === 'Statistics' && !row.topic.toLowerCase().includes('average'));
  assert.ok(graphRows.length > 0);
  for (const row of graphRows) {
    const question = generateLegacyQuestion(row, 731);
    assert.ok(question);
    assert.match(question.text, /picture graph|bar graph|pie chart|line graph|data table/i);
    assert.equal(checkAnswer(question, question.answer), true);
  }
});

test('prototype port does not substitute perimeter for triangle area', () => {
  const triangleRows = rows.filter((row) => row.topic.toLowerCase().includes('area of triangle'));
  assert.ok(triangleRows.length > 0);
  for (const row of triangleRows) {
    const question = generateLegacyQuestion(row, 919);
    assert.ok(question);
    assert.match(question.text, /triangle/i);
    assert.match(question.text, /area/i);
    assert.doesNotMatch(question.text, /perimeter/i);
  }
});

test('prototype port routes fraction and decimal addition/subtraction to matching content', () => {
  const specializedRows = rows.filter((row) =>
    row.topic.toLowerCase().includes('addition and subtraction') &&
    (row.sub_strand?.toLowerCase().includes('fraction') || row.sub_strand?.toLowerCase().includes('decimal')),
  );
  assert.ok(specializedRows.length > 0);
  for (const row of specializedRows) {
    const question = generateLegacyQuestion(row, 1217);
    assert.ok(question);
    if (row.sub_strand?.toLowerCase().includes('fraction')) {
      assert.match(question.text, /\d+\/\d+/);
    } else {
      assert.match(question.text, /\d+\.\d+/);
    }
  }
});

test('prototype port routes decimal multiplication and division to decimal questions', () => {
  const decimalRows = rows.filter((row) =>
    row.topic.toLowerCase().includes('multiplication and division') &&
    row.sub_strand?.toLowerCase().includes('decimal'),
  );
  assert.ok(decimalRows.length > 0);
  for (const row of decimalRows) {
    const question = generateLegacyQuestion(row, 1511);
    assert.ok(question);
    assert.match(question.text, /\d+\.\d+/);
  }
});

test('prototype answer checker accepts a right answer and rejects a wrong answer', () => {
  const row = rows.find((item) =>
    item.topic.toLowerCase().includes('addition and subtraction') &&
    !item.topic.toLowerCase().includes('fraction'),
  );
  assert.ok(row);
  const question = generateLegacyQuestion(row, 1877);
  assert.ok(question);
  assert.equal(checkAnswer(question, question.answer), true);
  assert.equal(checkAnswer(question, '__wrong__'), false);
});
