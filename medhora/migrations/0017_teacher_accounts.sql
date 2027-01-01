-- Add-only teacher approval. The canonical users.role check predates the teacher
-- role, so a teacher is an enabled account with an active grant in this table.
-- The grant is set and revoked only by an administrator.
CREATE TABLE IF NOT EXISTS teacher_accounts (
  uid TEXT PRIMARY KEY REFERENCES users(uid) ON DELETE CASCADE,
  approved_by TEXT NOT NULL REFERENCES users(uid),
  approved_at TEXT NOT NULL DEFAULT (datetime('now')),
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_teacher_accounts_active
  ON teacher_accounts(uid) WHERE revoked_at IS NULL;
