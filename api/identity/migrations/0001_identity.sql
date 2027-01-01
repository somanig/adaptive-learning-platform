-- Add-only identity schema. Passwords and credential material are never stored here.
-- Guardian links are not defined here. The canonical guardian_links table is the
-- one created by api/guardian/migrations/0001_guardian.sql, whose columns match the
-- live Turso table (docs/ARCHITECTURE.md section 5.3). This module reads it through
-- IdentityStore and must not create a second link table.
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('student', 'guardian', 'admin')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
