import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

test('migration 0004 preserves the live account_profiles row and foreign key while adding the guardian role', () => {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  for (const file of ['0001_init.sql', '0002_enrollment.sql', '0003_independent_reviewers.sql']) {
    sqlite.exec(readFileSync('cloudflare/migrations/' + file, 'utf8'));
  }
  // Live-only table from the recorded 0003_admin_profile.sql migration.
  sqlite.exec(`CREATE TABLE account_profiles (
    uid TEXT PRIMARY KEY REFERENCES users(uid), display_name TEXT NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );`);
  sqlite.exec("INSERT INTO users(uid,role,enabled) VALUES ('admin-1','admin',1),('student-1','student',1);");
  sqlite.exec("INSERT INTO account_profiles(uid,display_name,created_at,updated_at) VALUES ('admin-1','Synthetic Admin','2026-01-01T00:00:00.000Z','2026-01-02T00:00:00.000Z');");

  for (const file of [
    '0004_guardian_children.sql',
    '0005_guardian_consent.sql',
    '0006_guardian_deletion.sql',
    '0010_question_signoffs.sql',
    '0011_release_audit.sql',
  ]) {
    sqlite.exec(readFileSync('cloudflare/migrations/' + file, 'utf8'));
  }

  const users = sqlite.prepare('SELECT uid, role, enabled FROM users ORDER BY uid').all() as Array<{ uid: string; role: string; enabled: number }>;
  assert.deepEqual(users.map((row) => `${row.uid}:${row.role}:${row.enabled}`), ['admin-1:admin:1', 'student-1:student:1']);

  const profile = sqlite.prepare('SELECT uid, display_name, created_at, updated_at FROM account_profiles').get() as {
    uid: string; display_name: string; created_at: string; updated_at: string;
  };
  assert.deepEqual({ ...profile }, {
    uid: 'admin-1',
    display_name: 'Synthetic Admin',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-02T00:00:00.000Z',
  });

  const foreignKeys = sqlite.prepare('PRAGMA foreign_key_list(account_profiles)').all() as Array<{ table: string; from: string; to: string }>;
  assert.equal(foreignKeys.length, 1);
  assert.equal(foreignKeys[0].table, 'users');
  assert.equal(foreignKeys[0].from, 'uid');
  assert.equal(foreignKeys[0].to, 'uid');
  assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check').all(), []);

  sqlite.exec("INSERT INTO users(uid,role,enabled) VALUES ('guardian-1','guardian',1);");
  sqlite.exec("INSERT INTO child_profiles(id,display_name,primary_guardian_uid,created_at) VALUES ('child-1','Synthetic Child','guardian-1','2026-01-03T00:00:00.000Z');");
  const links = sqlite.prepare('SELECT guardian_uid, child_id FROM guardian_children').all() as Array<{ guardian_uid: string; child_id: string }>;
  assert.equal(links.length, 1);
  assert.equal(links[0].guardian_uid, 'guardian-1');
  assert.equal(links[0].child_id, 'child-1');

  const oldTables = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('users_v2','account_profiles_v2')").all();
  assert.equal(oldTables.length, 0);
});
