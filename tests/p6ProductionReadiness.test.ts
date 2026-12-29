import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { ConfidentialQuestionRecord, PublicQuestionRecord } from '../src/types/questionBank';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';
import { toStudentDeliveryQuestion } from '../server/lib/questionBankValidator';

const publicRecords = JSON.parse(
  readFileSync(new URL('../server/data/generatedP6QuestionBank.public.json', import.meta.url), 'utf8'),
) as PublicQuestionRecord[];
const confidentialRecords = JSON.parse(
  readFileSync(new URL('../server/data/generatedP6QuestionBank.private.json', import.meta.url), 'utf8'),
) as ConfidentialQuestionRecord[];

test('P6 runtime preserves all ten authored difficulty levels per Standard topic', () => {
  assert.equal(publicRecords.length, 6_400);
  assert.equal(confidentialRecords.length, 6_400);

  const publicById = new Map(publicRecords.map((record) => [record.questionId, record]));
  const privateById = new Map(confidentialRecords.map((record) => [record.questionId, record]));
  assert.equal(publicById.size, 6_400);
  assert.equal(privateById.size, 6_400);
  assert.deepEqual([...publicById.keys()].sort(), [...privateById.keys()].sort());

  const byTopicLevelPurpose = new Map<string, number>();
  const topicCounts = new Map<string, number>();
  const promptKeys = new Set<string>();

  for (const record of publicRecords) {
    assert.equal(record.cohort, 'P6_Standard');
    assert.equal(record.level, 'P6');
    assert.equal(record.pathway, 'Standard');
    assert.equal(record.difficultyLevel, undefined, 'Numeric internal difficulty must not be present in student-safe public records.');

    const privateRecord = privateById.get(record.questionId);
    assert.ok(privateRecord, `Missing confidential evaluator: ${record.questionId}`);
    const internalLevel = privateRecord.internalDifficultyLevel;
    assert.ok(Number.isInteger(internalLevel));
    assert.ok((internalLevel ?? 0) >= 1 && (internalLevel ?? 0) <= 10);

    const topic = record.microTopicId ?? 'missing-topic';
    topicCounts.set(topic, (topicCounts.get(topic) ?? 0) + 1);
    const cell = `${topic}|L${internalLevel}|${record.purpose}`;
    byTopicLevelPurpose.set(cell, (byTopicLevelPurpose.get(cell) ?? 0) + 1);

    const prompt = normalizeStudentFacingPrompt(record.stem);
    assert.ok(prompt.length > 0, `Empty normalized prompt: ${record.questionId}`);
    assert.equal(promptKeys.has(prompt), false, `Duplicate student prompt: ${record.questionId}`);
    promptKeys.add(prompt);

    assert.equal(record.publicationStatus, 'published');
    assert.equal(record.isActive, true);
    assert.equal(record.quarantineStatus, 'none');
    assert.equal(record.requiresHumanReview, false);
  }

  assert.equal(topicCounts.size, 8);
  for (const [topic, count] of topicCounts) {
    assert.equal(count, 800, `${topic} should contain 800 questions`);
    for (let level = 1; level <= 10; level += 1) {
      for (const purpose of ['guided_practice', 'independent_check', 'transfer', 'retention_check']) {
        assert.equal(
          byTopicLevelPurpose.get(`${topic}|L${level}|${purpose}`) ?? 0,
          20,
          `${topic} L${level} ${purpose} should contain 20 questions`,
        );
      }
    }
  }
  assert.equal(promptKeys.size, 6_400);
});

test('student delivery DTO never includes the internal numeric difficulty level', () => {
  const sample = publicRecords[0];
  assert.ok(sample);
  assert.ok(Number.isInteger(sample.difficultyLevel));
  const studentDto = toStudentDeliveryQuestion(sample);
  assert.equal('difficultyLevel' in studentDto, false);
  assert.equal('canonicalAnswer' in studentDto, false);
  assert.equal('evaluator' in studentDto, false);
  assert.equal('correctOptionIds' in studentDto, false);
});
