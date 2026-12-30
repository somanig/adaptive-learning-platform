import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CURRICULUM_OBJECTIVES } from '../server/data/curriculum';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../src/data/mathTopicCatalog';
import {
  getP6GeneratedObjectiveIdentity,
  getP6MathStrand,
  getP6VisualType,
  isP6QuestionBankSourcePath,
  P6_QUESTION_BANK_TEMPLATE_IDS,
  P6_QUESTIONS_PER_INTERNAL_LEVEL,
  P6_QUESTIONS_PER_PURPOSE_PER_LEVEL,
  selectP6RuntimeQuestions,
} from '../scripts/p6QuestionBankConfig';
import type { MathStrand, VisualModelType } from '../src/types/domain';

const officialP6Topics = SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.filter(
  (topic) => topic.grade === 'P6' && topic.scope === 'moe_official',
);
const objectiveIds = new Set(CURRICULUM_OBJECTIVES.map((objective) => objective.id));
const validStrands = new Set<MathStrand>([
  'Whole Numbers',
  'Fractions & Decimals',
  'Ratio & Percentage',
  'Measurement & Geometry',
  'Data Analysis',
  'Algebra',
]);
const validVisuals = new Set<VisualModelType>([
  'number_bond',
  'place_value',
  'fraction_strips',
  'bar_model',
  'area_grid',
  'ratio_scaler',
  'percent_grid',
  'angle_dial',
  'algebra_balance',
]);

test('question-bank generator maps all 23 official P6 Standard/Foundation topics to existing templates', () => {
  assert.equal(officialP6Topics.length, 23);
  assert.equal(officialP6Topics.filter((topic) => topic.pathway === 'Standard').length, 14);
  assert.equal(officialP6Topics.filter((topic) => topic.pathway === 'Foundation').length, 9);

  for (const topic of officialP6Topics) {
    const templateId = P6_QUESTION_BANK_TEMPLATE_IDS[topic.id];
    assert.ok(templateId, `Missing question-bank template mapping for ${topic.id}`);
    assert.ok(objectiveIds.has(templateId), `Template objective ${templateId} is not present for ${topic.id}`);
    assert.ok(validStrands.has(getP6MathStrand(topic)), `Invalid math strand for ${topic.id}`);
    assert.ok(validVisuals.has(getP6VisualType(topic, 'bar_model')), `Invalid visual model for ${topic.id}`);

    const identity = getP6GeneratedObjectiveIdentity(topic.id, topic.pathway);
    assert.ok(identity.id.startsWith(topic.pathway === 'Foundation' ? 'p6f_bank_' : 'p6s_bank_'));
    assert.ok(identity.code.startsWith(topic.pathway === 'Foundation' ? 'P6F-QB-' : 'P6S-QB-'));
  }
});

test('P6 topic-to-strand mapping keeps Statistics and Measurement/Geometry out of Ratio & Percentage', () => {
  const average = officialP6Topics.find((topic) => topic.id === 'sg-math-p6-average');
  const circle = officialP6Topics.find((topic) => topic.id === 'sg-math-p6-circle');
  const foundationPie = officialP6Topics.find((topic) => topic.id === 'sg-math-p6f-pie');
  assert.ok(average && circle && foundationPie);
  assert.equal(getP6MathStrand(average), 'Data Analysis');
  assert.equal(getP6MathStrand(circle), 'Measurement & Geometry');
  assert.equal(getP6MathStrand(foundationPie), 'Data Analysis');
  assert.equal(getP6VisualType(average, 'bar_model'), 'bar_model');
  assert.equal(getP6VisualType(circle, 'bar_model'), 'area_grid');
  assert.equal(getP6VisualType(foundationPie, 'angle_dial'), 'bar_model');
});

test('P6 question-bank source discovery includes Standard, legacy and Foundation folders', () => {
  assert.equal(isP6QuestionBankSourcePath('p6-algebra-simplify/level-01.json'), true);
  assert.equal(isP6QuestionBankSourcePath('p6s-fraction-division/level-01.json'), true);
  assert.equal(isP6QuestionBankSourcePath('p6f-frac-div/level-01.json'), true);
  assert.equal(isP6QuestionBankSourcePath('p5-standard/topic/level-01.json'), false);
});

test('P6 runtime volume is 16 questions per topic and internal difficulty level across four purposes', () => {
  assert.equal(P6_QUESTIONS_PER_INTERNAL_LEVEL, 16);
  assert.equal(P6_QUESTIONS_PER_PURPOSE_PER_LEVEL, 4);
  assert.equal(P6_QUESTIONS_PER_PURPOSE_PER_LEVEL * 4, P6_QUESTIONS_PER_INTERNAL_LEVEL);
});

test('P6 runtime selection keeps 20 questions per internal level across four purposes', () => {
  assert.equal(P6_QUESTIONS_PER_INTERNAL_LEVEL, 16);
  assert.equal(P6_QUESTIONS_PER_PURPOSE_PER_LEVEL, 4);
  const purposes = ['guided_practice', 'independent_check', 'transfer', 'retention_check'];
  const candidates = purposes.flatMap((purpose) =>
    Array.from({ length: 4 }, (_, index) => ({ purpose, index })),
  );
  const selected = selectP6RuntimeQuestions(candidates);
  assert.equal(selected.length, 16);
  for (const purpose of purposes) {
    const group = selected.filter((question) => question.purpose === purpose);
    assert.equal(group.length, 4);
    assert.deepEqual(group.map((question) => question.index), [0, 1, 2, 3]);
  }
});

test('P6 runtime selection downsamples legacy 20-candidate purposes to four evenly spaced questions', () => {
  const purposes = ['guided_practice', 'independent_check', 'transfer', 'retention_check'];
  const candidates = purposes.flatMap((purpose) =>
    Array.from({ length: 20 }, (_, index) => ({ purpose, index })),
  );
  const selected = selectP6RuntimeQuestions(candidates);
  assert.equal(selected.length, 16);
  for (const purpose of purposes) {
    const group = selected.filter((question) => question.purpose === purpose);
    assert.deepEqual(group.map((question) => question.index), [0, 5, 10, 15]);
  }
});
