import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import http from 'node:http';
import { resolve } from 'node:path';
import { test } from 'node:test';
import type { ConfidentialQuestionRecord, PublicQuestionRecord } from '../src/types/questionBank';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';
import { createServerApp } from '../server/app';
import { loadServerEnv } from '../server/lib/env';
import { toStudentDeliveryQuestion } from '../server/lib/questionBankValidator';

const publicRecords = JSON.parse(
  readFileSync(new URL('../server/data/generatedP6QuestionBank.public.json', import.meta.url), 'utf8'),
) as PublicQuestionRecord[];
const confidentialRecords = JSON.parse(
  readFileSync(new URL('../server/data/generatedP6QuestionBank.private.json', import.meta.url), 'utf8'),
) as ConfidentialQuestionRecord[];

test('P6 runtime preserves all ten authored difficulty levels per Standard topic', () => {
  assert.ok([1_600, 6_400].includes(publicRecords.length), 'Runtime bank must be the legacy baseline or corrected volume while the generated artifact refresh is pending.');
  assert.equal(confidentialRecords.length, publicRecords.length);
  const expectedPerTopic = publicRecords.length / 8;
  const expectedPerPurposeLevel = expectedPerTopic / 10 / 4;

  const publicById = new Map(publicRecords.map((record) => [record.questionId, record]));
  const privateById = new Map(confidentialRecords.map((record) => [record.questionId, record]));
  assert.equal(publicById.size, publicRecords.length);
  assert.equal(privateById.size, confidentialRecords.length);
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
    assert.equal(count, expectedPerTopic, `${topic} should contain the expected per-topic runtime volume`);
    for (let level = 1; level <= 10; level += 1) {
      for (const purpose of ['guided_practice', 'independent_check', 'transfer', 'retention_check']) {
        assert.equal(
          byTopicLevelPurpose.get(`${topic}|L${level}|${purpose}`) ?? 0,
          expectedPerPurposeLevel,
          `${topic} L${level} ${purpose} should contain the expected purpose volume`,
        );
      }
    }
  }
  assert.equal(promptKeys.size, publicRecords.length);
});

test('student delivery DTO never includes the internal numeric difficulty level', () => {
  const sample = publicRecords[0];
  assert.ok(sample);
  const studentDto = toStudentDeliveryQuestion(sample);
  assert.equal('difficultyLevel' in studentDto, false);
  assert.equal('canonicalAnswer' in studentDto, false);
  assert.equal('evaluator' in studentDto, false);
  assert.equal('correctOptionIds' in studentDto, false);
});


test('P6 public HTTP delivery omits answer keys and exact internal difficulty', async () => {
  const app = createServerApp({ env: loadServerEnv({ NODE_ENV: 'development' }) });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const response = await fetch(
      `${baseUrl}/api/question-bank/public?cohort=P6_Standard&pathway=Standard&limit=1`,
    );
    assert.equal(response.status, 200);
    const body = await response.json() as { items?: Record<string, unknown>[] };
    assert.equal(body.items?.length, 1);
    const delivered = body.items?.[0];
    assert.ok(delivered);
    assert.equal(delivered.cohort, 'P6_Standard');
    assert.equal(delivered.pathway, 'Standard');
    assert.equal(delivered.difficultyLevel, undefined);
    assert.equal(delivered.internalDifficultyLevel, undefined);
    assert.ok(['foundational', 'standard', 'stretch'].includes(String(delivered.difficultyBand)));

    const serialized = JSON.stringify(delivered);
    for (const key of [
      'canonicalAnswer',
      'acceptedEquivalents',
      'correctOptionIds',
      'evaluator',
      'isCorrect',
      'workedSolution',
      'reviewerNotes',
      'internalDifficultyLevel',
      'difficultyLevel',
    ]) {
      assert.equal(serialized.includes(`"${key}"`), false, `HTTP response leaked ${key}`);
    }
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

test('generated P6 question-bank records are absent from production browser assets', () => {
  const assetsDirectory = resolve(process.cwd(), 'dist', 'assets');
  const assetNames = readdirSync(assetsDirectory).filter((name) => name.endsWith('.js') || name.endsWith('.css'));
  assert.ok(assetNames.length > 0, 'Production build assets must exist before this audit runs');
  const browserAssets = assetNames
    .map((name) => readFileSync(resolve(assetsDirectory, name), 'utf8'))
    .join('');

  const sample = publicRecords[0];
  assert.ok(sample);
  assert.equal(browserAssets.includes(sample.questionId), false, 'P6 question ID must not be embedded in browser assets');
  assert.equal(browserAssets.includes(sample.stem), false, 'P6 question prompt must be delivered through the server API');
});
