// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';

const AT = String.fromCharCode(64);
const emailA = 'bootstrap-admin' + AT + 'example.invalid';
const emailB = 'other-bootstrap' + AT + 'example.invalid';

let dir: string;
let dbUrl: string;
let dbPath: string;

async function setupDatabase() {
  const client = createClient({ url: dbUrl });
  try {
    for (const file of ['0001_users_and_profiles.sql', '0009_content_review_release.sql']) {
      await client.executeMultiple(readFileSync(join(process.cwd(), 'migrations', file), 'utf8'));
    }
  } finally {
    client.close();
  }
}

function runScript(env: Record<string, string | undefined>, args: string[] = []) {
  const merged: Record<string, string | undefined> = {
    ...process.env,
    TURSO_DATABASE_URL: dbUrl,
    TURSO_AUTH_TOKEN: '',
    BOOTSTRAP_ADMIN_EMAIL: '',
    ALLOW_BOOTSTRAP_ADMIN: '',
    ...env,
  };
  for (const key of Object.keys(merged)) {
    if (merged[key] === '') delete merged[key];
  }
  return spawnSync(process.execPath, [join(process.cwd(), 'scripts', 'bootstrap-admin.mjs'), ...args], {
    cwd: process.cwd(),
    env: merged as NodeJS.ProcessEnv,
    encoding: 'utf8',
  });
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-bootstrap-'));
  dbPath = join(dir, 'bootstrap.db');
  dbUrl = 'file:' + dbPath;
  await setupDatabase();
});

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('guarded first-admin bootstrap script', () => {
  it('refuses missing or unconfirmed input and writes the bootstrap_admin row once', async () => {
    expect(runScript({}).status).not.toBe(0);
    expect(runScript({ BOOTSTRAP_ADMIN_EMAIL: emailA }).status).not.toBe(0);
    expect(runScript({ BOOTSTRAP_ADMIN_EMAIL: 'not-an-email', ALLOW_BOOTSTRAP_ADMIN: 'true' }).status).not.toBe(0);

    const first = runScript({ BOOTSTRAP_ADMIN_EMAIL: emailA, ALLOW_BOOTSTRAP_ADMIN: 'true' });
    expect(first.status).toBe(0);
    const client = createClient({ url: dbUrl });
    try {
      const row = await client.execute({ sql: 'SELECT email,claimed_uid FROM bootstrap_admin WHERE singleton=1', args: [] });
      expect(row.rows).toHaveLength(1);
      expect(row.rows[0]!.email).toBe(emailA);
      expect(row.rows[0]!.claimed_uid).toBeNull();
    } finally {
      client.close();
    }

    const same = runScript({ BOOTSTRAP_ADMIN_EMAIL: emailA, ALLOW_BOOTSTRAP_ADMIN: 'true' });
    expect(same.status).toBe(0);
    expect((same.stdout ?? '').toLowerCase()).toContain('no write');
    expect(runScript({ BOOTSTRAP_ADMIN_EMAIL: emailB, ALLOW_BOOTSTRAP_ADMIN: 'true' }).status).not.toBe(0);
  });

  it('refuses to overwrite a claimed bootstrap row or run when an enabled admin exists', async () => {
    const client = createClient({ url: dbUrl });
    try {
      await client.execute({ sql: 'UPDATE bootstrap_admin SET claimed_uid=?, email=NULL WHERE singleton=1', args: ['claimed-uid'] });
    } finally {
      client.close();
    }
    expect(runScript({ BOOTSTRAP_ADMIN_EMAIL: emailA, ALLOW_BOOTSTRAP_ADMIN: 'true' }).status).not.toBe(0);

    const freshDir = mkdtempSync(join(tmpdir(), 'medhora-bootstrap-admin-'));
    const freshUrl = 'file:' + join(freshDir, 'fresh.db');
    const previousUrl = dbUrl;
    dbUrl = freshUrl;
    try {
      await setupDatabase();
      const fresh = createClient({ url: dbUrl });
      try {
        await fresh.execute({ sql: "INSERT INTO users(uid,role,enabled) VALUES('existing-admin','admin',1)", args: [] });
      } finally {
        fresh.close();
      }
      expect(runScript({ BOOTSTRAP_ADMIN_EMAIL: emailA, ALLOW_BOOTSTRAP_ADMIN: 'true' }).status).not.toBe(0);
    } finally {
      dbUrl = previousUrl;
      rmSync(freshDir, { recursive: true, force: true });
    }
  });
});
