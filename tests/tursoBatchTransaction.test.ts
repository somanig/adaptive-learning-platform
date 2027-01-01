import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { createDatabase } from '../cloudflare/database';

test('Turso database batch rolls back every statement when one statement fails', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'turso-batch-'));
  try {
    const db = createDatabase(createClient({ url: `file:${join(dir, 'test.db')}` }));
    await db.prepare('CREATE TABLE entries (id TEXT PRIMARY KEY)').run();
    await assert.rejects(
      db.batch([
        db.prepare('INSERT INTO entries (id) VALUES (?)').bind('first'),
        db.prepare('INSERT INTO entries (id) VALUES (?)').bind('second'),
        db.prepare('INSERT INTO missing_table (id) VALUES (?)').bind('boom'),
      ]),
    );
    const count = await db.prepare('SELECT count(*) AS n FROM entries').first<{ n: number }>();
    assert.equal(count?.n, 0, 'the first inserts must roll back with the failed statement');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
