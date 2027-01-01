// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import type { Client } from '@libsql/client/web';
import { getDb } from '../worker/db';
import { getReviewQueue } from '../worker/reviewRelease';
import { reviewQuestion } from '../worker/reviewHelper';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

let dir: string;
let raw: Client;
let dbShim: { execute: Client['execute']; batch: Client['batch']; close: () => void };
let seq = 0;

async function applyMigrations() {
  for (const file of ['0001_users_and_profiles.sql', '0009_content_review_release.sql']) {
    const sql = readFileSync(join(process.cwd(), 'migrations', file), 'utf8');
    await raw.executeMultiple(sql);
  }
}

async function seedTopic(id: string) {
  await raw.execute({
    sql: `INSERT INTO topics(id,objective_id,digest,objective_json,question_count) VALUES(?,?,?,?,?)`,
    args: [id, 'objective-' + id, 'v1', JSON.stringify({ title: 'Synthetic topic ' + id, pathway: 'P6 Standard' }), 4],
  });
}

async function seedQuestion(topicId: string, id: string, ordinal: number, reviewJson: Record<string, unknown>, privateJson?: Record<string, unknown>) {
  const publicJson = JSON.stringify({
    questionId: id, stem: reviewJson.prompt ?? 'Synthetic question ' + id, optionsPublic: [],
    hintsSafe: {}, format: 'numeric', publicationStatus: 'published', quarantineStatus: 'none',
    requiresHumanReview: false, isActive: true,
  });
  const privateData = privateJson ?? {
    evaluator: { evaluatorId: 'eval_' + id, evaluatorVersion: '1.0.0', evaluatorType: 'deterministic_numeric', canonicalAnswer: reviewJson.answer, allowEquivalentForms: true },
    explanation: 'Synthetic explanation.',
  };
  await raw.execute({
    sql: `INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example) VALUES(?,?,?,?,?,?,?,?,?,?,0)`,
    args: [id, topicId, 'v1', ordinal, 'guided_practice', 5, publicJson, JSON.stringify(privateData), JSON.stringify(reviewJson), 1],
  });
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-review-helper-'));
  raw = createClient({ url: 'file:' + join(dir, 'review-helper.db') });
  await applyMigrations();
  dbShim = {
    execute: (input) => raw.execute(input),
    batch: (statements, mode) => raw.batch(statements, mode),
    close: () => {},
  };
  vi.mocked(getDb).mockReturnValue(dbShim as unknown as ReturnType<typeof getDb>);
});

afterAll(() => {
  raw.close();
  rmSync(dir, { recursive: true, force: true });
});

beforeEach(() => {
  seq += 1;
});

describe('reviewer helper', () => {
  it('flags a hint leak', () => {
    const question = {
      stem: 'What is 2 + 2?',
      answer: '4',
      hints: { L0: 'The answer is 4.' },
      private_json: JSON.stringify({ evaluator: { canonicalAnswer: '4' } }),
      review_json: JSON.stringify({ prompt: 'What is 2 + 2?', answer: '4', hintLadder: { L0: 'The answer is 4.' } }),
    };
    expect(reviewQuestion(question).map((flag) => flag.flag)).toContain('hint_leak');
  });

  it('flags an answer mismatch', () => {
    const question = {
      answer: '4',
      private_json: JSON.stringify({ evaluator: { canonicalAnswer: '5' } }),
      review_json: JSON.stringify({ answer: '4' }),
    };
    expect(reviewQuestion(question).map((flag) => flag.flag)).toContain('answer_mismatch');
  });

  it('flags a duplicate stem against a sibling', () => {
    const first = { id: 'q-first', stem: 'Shared stem', answer: '4' };
    const second = { id: 'q-second', stem: 'Shared stem', answer: '7' };
    expect(reviewQuestion(second, [first, second]).map((flag) => flag.flag)).toContain('duplicate');
  });

  it('lists flagged questions before clean ones in the sign-off queue', async () => {
    const topic = `topic-helper-${seq}`;
    await seedTopic(topic);
    await seedQuestion(topic, `shared-a-${seq}`, 0, {
      prompt: 'Shared prompt', answer: '4', hintLadder: { L0: 'Think carefully.' },
    });
    await seedQuestion(topic, `shared-b-${seq}`, 1, {
      prompt: 'Shared prompt', answer: '7', hintLadder: { L0: 'Think carefully.' },
    });
    await seedQuestion(topic, `leak-${seq}`, 2, {
      prompt: 'Leak prompt', answer: '4', hintLadder: { L0: 'The answer is 4.' },
    }, {
      evaluator: { evaluatorId: 'eval', evaluatorVersion: '1.0.0', evaluatorType: 'deterministic_numeric', canonicalAnswer: '4', allowEquivalentForms: true },
    });
    await seedQuestion(topic, `clean-${seq}`, 3, {
      prompt: 'Unique prompt', answer: '9', hintLadder: { L0: 'Think carefully.' },
    });

    const queue = await getReviewQueue(raw, topic);
    expect(queue).not.toBeNull();
    expect(queue!.questions[0]!.flags.length).toBeGreaterThan(0);
    expect(queue!.questions[queue!.questions.length - 1]!.flags).toEqual([]);
    const leaked = queue!.questions.find((item) => item.id === `leak-${seq}`);
    expect(leaked?.flags).toContain('hint_leak');
    expect(leaked?.flagReasons.length).toBeGreaterThan(0);
    const duplicated = queue!.questions.find((item) => item.id === `shared-b-${seq}`);
    expect(duplicated?.flags).toContain('duplicate');
  });
});