import { createClient } from '@libsql/client';

// Guarded first-admin bootstrap. The admin email is read only from the
// BOOTSTRAP_ADMIN_EMAIL environment variable. No email address is stored here.
// This script writes one bootstrap_admin row and claims nothing else. The
// worker's /api/enrollment route turns that row into the first admin account
// after the matching Google account signs in with a verified email.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fail(message) {
  console.error(message);
  process.exit(1);
}

const email = (process.env.BOOTSTRAP_ADMIN_EMAIL ?? '').trim().toLowerCase();
if (!email) fail('Refusing bootstrap: BOOTSTRAP_ADMIN_EMAIL is not set.');
if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
  fail('Refusing bootstrap: BOOTSTRAP_ADMIN_EMAIL is not a valid email address.');
}
if ((process.env.ALLOW_BOOTSTRAP_ADMIN ?? '').trim().toLowerCase() !== 'true') {
  fail('Refusing bootstrap: set ALLOW_BOOTSTRAP_ADMIN=true to confirm the write.');
}
const url = (process.env.TURSO_DATABASE_URL ?? '').trim();
if (!url) fail('Refusing bootstrap: TURSO_DATABASE_URL is not configured.');
const token = (process.env.TURSO_AUTH_TOKEN ?? '').trim() || undefined;

const db = createClient({ url, authToken: token });
try {
  const table = await db.execute({
    sql: "SELECT name FROM sqlite_master WHERE type='table' AND name='bootstrap_admin'",
    args: [],
  });
  if (table.rows.length === 0) {
    fail('Refusing bootstrap: table bootstrap_admin is missing. Apply migrations first (do not run them from this script).');
  }
  const admins = await db.execute({
    sql: "SELECT uid FROM users WHERE role='admin' AND enabled=1 LIMIT 1",
    args: [],
  });
  if (admins.rows.length > 0) {
    fail('Refusing bootstrap: an enabled administrator already exists.');
  }
  const existing = await db.execute({
    sql: 'SELECT email,claimed_uid FROM bootstrap_admin WHERE singleton=1',
    args: [],
  });
  const row = existing.rows[0];
  if (row) {
    if (row.claimed_uid) fail('Refusing bootstrap: the first administrator was already claimed.');
    const currentEmail = typeof row.email === 'string' ? row.email.trim().toLowerCase() : '';
    if (currentEmail === email) {
      console.log('Bootstrap administrator row already matches this email; no write was performed.');
      process.exit(0);
    }
    if (!process.argv.includes('--replace')) {
      fail('Refusing bootstrap: a different unclaimed bootstrap email already exists. Pass --replace to replace it.');
    }
  }
  await db.execute({
    sql: `INSERT INTO bootstrap_admin(singleton,email,claimed_uid) VALUES(1,?,NULL)
      ON CONFLICT(singleton) DO UPDATE SET email=excluded.email,claimed_uid=NULL`,
    args: [email],
  });
  console.log('Wrote the bootstrap_admin row. The matching verified account can now claim the first admin role.');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Bootstrap failed.');
  process.exitCode = 1;
} finally {
  db.close();
}
