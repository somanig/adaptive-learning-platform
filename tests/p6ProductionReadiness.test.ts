import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import http from 'node:http';
import { resolve } from 'node:path';
import { test } from 'node:test';
import type { ConfidentialQuestionRecord, PublicQuestionRecord } from '../src/types/questionBank';
import { createServerApp } from '../server/app';
import { loadServerEnv } from '../server/lib/env';

const publicRecords = JSON.parse(
  readFileSync(new URL('../server/data/generatedP6QuestionBank.public.json', import.meta.url), 'utf8'),
) as PublicQuestionRecord[];
const confidentialRecords = JSON.parse(
  readFileSync(new URL('../server/data/generatedP6QuestionBank.private.json', import.meta.url), 'utf8'),
) as ConfidentialQuestionRecord[];

test('P6 technical-preview records stay out of the public runtime until independent approval', () => {
  assert.equal(publicRecords.length, 0, 'No P6 topic has independent approval; public delivery artifact must remain empty.');
  const previews = confidentialRecords.filter((record) => record.objectiveId.startsWith('p6s_bank_'));
  assert.equal(previews.length, 1600, 'Server-side preview corpus should preserve all generated candidate records.');
  const ids = new Set(previews.map((record) => record.questionId));
  assert.equal(ids.size, previews.length, 'Preview question IDs must be unique.');
  const topicCounts = new Map<string, number>();
  const topicLevelCounts = new Map<string, number>();
  for (const record of previews) {
    const level = record.internalDifficultyLevel;
    assert.ok(Number.isInteger(level) && (level ?? 0) >= 1 && (level ?? 0) <= 10);
    topicCounts.set(record.objectiveId, (topicCounts.get(record.objectiveId) ?? 0) + 1);
    const key = record.objectiveId + '|L' + level;
    topicLevelCounts.set(key, (topicLevelCounts.get(key) ?? 0) + 1);
  }
  assert.equal(topicCounts.size, 8);
  for (const [topic, count] of topicCounts) {
    assert.equal(count, 200, topic + ' should retain 20 candidate records at each of ten levels.');
    for (let level = 1; level <= 10; level += 1) {
      assert.equal(topicLevelCounts.get(topic + '|L' + level), 20, topic + ' level ' + level + ' candidate count mismatch.');
    }
  }
});

test('P6 public HTTP delivery returns no unapproved technical-preview questions', async () => {
  const app = createServerApp({ env: loadServerEnv({ NODE_ENV: 'development' }) });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const response = await fetch(
      `${baseUrl}/api/question-bank/public?cohort=P6_Standard&pathway=Standard&limit=10`,
    );
    assert.equal(response.status, 200);
    const body = await response.json() as { items?: Record<string, unknown>[] };
    assert.ok((body.items ?? []).every((item) => !String(item.objectiveId ?? '').startsWith('p6s_bank_')), 'Generated P6 technical-preview questions must not be exposed to students.');
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

// Keep this title stable: the small CI tier skips this build-dependent test by name.
test('generated P6 question-bank records are absent from production browser assets', () => {
  const assetsDirectory = resolve(process.cwd(), 'dist', 'assets');
  const assetNames = readdirSync(assetsDirectory).filter((name) => name.endsWith('.js') || name.endsWith('.css'));
  assert.ok(assetNames.length > 0, 'Production build assets must exist before this audit runs');
  const browserAssets = assetNames
    .map((name) => readFileSync(resolve(assetsDirectory, name), 'utf8'))
    .join('');
  const sample = confidentialRecords.find((record) => record.objectiveId.startsWith('p6s_bank_'));
  assert.ok(sample);
  assert.equal(browserAssets.includes(sample.questionId), false, 'P6 question ID must not be embedded in browser assets');
});
