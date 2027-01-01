// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import type { Client } from '@libsql/client/web';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

let dir: string;
let raw: Client;
let dbShim: { execute: Client['execute']; batch: Client['batch']; close: () => void };
let worker: ReturnType<typeof createWorker>;
let seq = 0;

async function applyMigrations() {
  for (const file of ['0001_users_and_profiles.sql', '0009_content_review_release.sql', '0016_generated_items.sql']) {
    await raw.executeMultiple(readFileSync(join(process.cwd(), 'migrations', file), 'utf8'));
  }
}

async function seedUser(uid: string, role: string) {
  await raw.execute({ sql: 'INSERT INTO users(uid,role,enabled) VALUES(?,?,1)', args: [uid, role] });
}

async function seedGenerated(
  id: string,
  options: { flagged: boolean; servedCount: number; seedParams?: Record<string, unknown> },
) {
  await raw.execute({
    sql: `INSERT INTO generated_items(id,objective_id,generator_version,seed_params_json,flagged,served_count)
      VALUES(?,?,?,?,?,?)`,
    args: [
      id, 'objective-1', '1.0.0',
      JSON.stringify(options.seedParams ?? { seed: 7, templateId: 'template-a', a: 2, b: 3 }),
      options.flagged ? 1 : 0, options.servedCount,
    ],
  });
}

function request(path: string, uid: string | null) {
  return new Request('https://medhora.test' + path, {
    headers: uid ? { Authorization: 'Bearer ' + uid } : {},
  });
}

async function call(path: string, uid: string | null) {
  const response = await worker.fetch(request(path, uid), {
    ENVIRONMENT: 'test',
    FIREBASE_PROJECT_ID: 'medhora-test-project',
    TURSO_DATABASE_URL: 'libsql://test.example',
  });
  return { status: response.status, data: await response.json() as Record<string, unknown> };
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-generated-review-'));
  raw = createClient({ url: 'file:' + join(dir, 'review.db') });
  await applyMigrations();
  dbShim = {
    execute: (input) => raw.execute(input),
    batch: (statements, mode) => raw.batch(statements, mode),
    close: () => {},
  };
  vi.mocked(getDb).mockReturnValue(dbShim as unknown as ReturnType<typeof getDb>);
  worker = createWorker(async (token) => token);
});

afterAll(() => {
  raw.close();
  rmSync(dir, { recursive: true, force: true });
});

beforeEach(async () => {
  seq += 1;
  await raw.execute('DELETE FROM generated_items');
  await seedUser(`reviewer-${seq}`, 'reviewer');
  await seedUser(`admin-${seq}`, 'admin');
  await seedUser(`student-${seq}`, 'student');
  await seedGenerated(`flagged-high-${seq}`, {
    flagged: true, servedCount: 9,
    seedParams: { seed: 7, templateId: 'template-a', a: 2, b: 3, learnerId: 'child-secret', email: 'child@example.test' },
  });
  await seedGenerated(`flagged-low-${seq}`, { flagged: true, servedCount: 1 });
  await seedGenerated(`clean-${seq}`, { flagged: false, servedCount: 8 });
  await seedGenerated(`flagged-unserved-${seq}`, { flagged: true, servedCount: 0 });
});

describe('MEDHORA reviewer reports and sample route', () => {
  it('refuses signed-out callers on both reviewer lists', async () => {
    expect((await call('/api/review-reports', null)).status).toBe(401);
    expect((await call('/api/review-samples', null)).status).toBe(401);
  });

  it('refuses a non-reviewer on both reviewer lists', async () => {
    expect((await call('/api/review-reports', `student-${seq}`)).status).toBe(403);
    expect((await call('/api/review-samples', `student-${seq}`)).status).toBe(403);
  });

  it('lists only flagged generated items as reported questions and strips child data', async () => {
    const result = await call('/api/review-reports', `reviewer-${seq}`);
    expect(result.status).toBe(200);
    const reports = result.data.reports as Array<Record<string, unknown>>;
    expect(reports.map((report) => report.itemId)).toEqual([
      `flagged-high-${seq}`, `flagged-low-${seq}`, `flagged-unserved-${seq}`,
    ]);
    expect(reports[0]).toMatchObject({
      objectiveId: 'objective-1', templateId: 'template-a', templateVersion: '1.0.0', servedCount: 9, flagged: true,
    });
    expect(reports[0]!.parameters).toMatchObject({ seed: 7, a: 2, b: 3 });
    expect(JSON.stringify(result.data)).not.toContain('child-secret');
    expect(JSON.stringify(result.data)).not.toContain('child@example.test');
    expect(reports[0]!.parameters).not.toHaveProperty('templateId');
    expect(reports[0]!.parameters).not.toHaveProperty('learnerId');
    expect(reports[0]!.parameters).not.toHaveProperty('email');

    expect((await call('/api/review-reports', `admin-${seq}`)).status).toBe(200);
  });

  it('samples only generated items that were served, in served-count order', async () => {
    const result = await call('/api/review-samples', `reviewer-${seq}`);
    expect(result.status).toBe(200);
    const samples = result.data.samples as Array<Record<string, unknown>>;
    expect(samples.map((sample) => sample.itemId)).toEqual([
      `flagged-high-${seq}`, `clean-${seq}`, `flagged-low-${seq}`,
    ]);
    expect(samples.map((sample) => sample.servedCount)).toEqual([9, 8, 1]);
    expect(JSON.stringify(result.data)).not.toContain('child-secret');
  });

  it('bounds the sample list and rejects a bad limit', async () => {
    const limited = await call('/api/review-samples?limit=2', `reviewer-${seq}`);
    expect(limited.status).toBe(200);
    expect((limited.data.samples as unknown[]).length).toBe(2);

    expect((await call('/api/review-samples?limit=0', `reviewer-${seq}`)).status).toBe(400);
    expect((await call('/api/review-samples?limit=51', `reviewer-${seq}`)).status).toBe(400);
    expect((await call('/api/review-reports?limit=no', `reviewer-${seq}`)).status).toBe(400);
  });
});
