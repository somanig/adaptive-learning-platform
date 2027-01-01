// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';

let dir: string;
let db: ReturnType<typeof createClient>;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-qbank-indexes-'));
  db = createClient({ url: 'file:' + join(dir, 'indexes.db') });
  for (const file of ['0001_users_and_profiles.sql', '0002_subjects.sql', '0003_curriculum.sql', '0009_content_review_release.sql', '0010_question_bank_indexes.sql']) {
    const sql = readFileSync(join(process.cwd(), 'migrations', file), 'utf8');
    await db.executeMultiple(sql);
  }
});

afterAll(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('question bank indexes (migration 0010)', () => {
  it('creates the new indexes', async () => {
    const result = await db.execute({
      sql: `SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'idx_%' ORDER BY name`,
      args: [],
    });
    const names = result.rows.map((row) => String(row.name ?? row[0]));
    expect(names).toContain('idx_questions_topic_ordinal_id');
    expect(names).toContain('idx_questions_topic_digest');
    expect(names).toContain('idx_questions_topic_valid_ordinal');
    expect(names).toContain('idx_question_signoffs_topic_question_pass');
    expect(names).toContain('idx_topics_release_digest');
    expect(names).toContain('idx_curriculum_level_pathway');
  });

  it('uses an index for the main question-pick query', async () => {
    const result = await db.execute({
      sql: `EXPLAIN QUERY PLAN SELECT id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example,content_review_pass FROM questions WHERE topic_id=? ORDER BY ordinal, id`,
      args: ['topic-0'],
    });
    const plan = result.rows.map((row) => String(row.detail ?? row[3] ?? Object.values(row).join(' '))).join(' ');
    expect(plan).toMatch(/USING INDEX/i);
    expect(plan).not.toMatch(/SCAN questions/i);
  });
});