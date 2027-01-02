import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { validateQuestionBankDrafts } from '../scripts/validate-question-bank-drafts';

const SAMPLE = join(process.cwd(), 'content', 'drafts', 'question-bank', 'p5-10m', 'level-01.json');
const scratchDirs: string[] = [];

after(() => {
  for (const dir of scratchDirs) rmSync(dir, { recursive: true, force: true });
});

function sampleBatch(): { target: unknown; questions: { questionId: string; publicationStatus: string }[] } {
  return JSON.parse(readFileSync(SAMPLE, 'utf8'));
}

function scratchRoot(batches: Record<string, unknown>): string {
  const dir = mkdtempSync(join(tmpdir(), 'drafts-'));
  scratchDirs.push(dir);
  for (const [name, batch] of Object.entries(batches)) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), JSON.stringify(batch));
  }
  return dir;
}

describe('question bank draft validation', () => {
  it('passes every draft committed under content/drafts', () => {
    const summary = validateQuestionBankDrafts({ scope: 'all' });
    assert.equal(summary.status, 'PASS');
    assert.ok(summary.filesChecked > 400, `expected more than 400 draft files, found ${summary.filesChecked}`);
    assert.ok(summary.questionsChecked >= summary.filesChecked * 16, 'every batch carries at least 16 questions');
    assert.ok(summary.questionsChecked <= summary.filesChecked * 80, 'no batch carries more than 80 questions');
  });

  it('passes the P5 and P6 scopes on their own', () => {
    const summary = validateQuestionBankDrafts({ scope: 'p5-p6' });
    assert.equal(summary.scope, 'p5-p6');
    assert.ok(summary.filesChecked > 400, `expected more than 400 P5/P6 files, found ${summary.filesChecked}`);
  });

  it('rejects an unsupported scope', () => {
    assert.throws(
      () => validateQuestionBankDrafts({ scope: 'p7' as never }),
      /Unsupported question-bank validation scope: p7/,
    );
  });

  it('rejects a batch that was marked published', () => {
    const batch = sampleBatch();
    batch.questions[0]!.publicationStatus = 'published';
    const root = scratchRoot({ 'topic/level-01.json': batch });
    assert.throws(() => validateQuestionBankDrafts({ root }), /must remain unpublished and require human review/);
  });

  it('rejects a batch with the wrong number of questions', () => {
    const batch = sampleBatch();
    batch.questions.pop();
    const root = scratchRoot({ 'topic/level-01.json': batch });
    assert.throws(() => validateQuestionBankDrafts({ root }), /Expected 80 questions; found 79/);
  });

  it('rejects the same question id in two batches', () => {
    const batch = sampleBatch();
    const root = scratchRoot({ 'topic/level-01.json': batch, 'topic/level-02.json': sampleBatch() });
    assert.throws(() => validateQuestionBankDrafts({ root }), /Duplicate or missing questionId/);
  });
});
