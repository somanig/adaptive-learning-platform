-- Add-only merge schema for TASK-026 (docs/ARCHITECTURE.md Phase 3).
-- Never drops or renames an old table or column. New objects use new names.
-- Run only after a backup, through the deploy path. Do not run by hand.

-- Marks rows copied from the old medhora practice_attempts table.
ALTER TABLE attempts ADD COLUMN legacy_source TEXT;
ALTER TABLE attempts ADD COLUMN legacy_practice_attempt_id TEXT;
ALTER TABLE attempts ADD COLUMN legacy_question_json TEXT;
ALTER TABLE attempts ADD COLUMN legacy_difficulty TEXT;
ALTER TABLE attempts ADD COLUMN legacy_curriculum_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS attempts_legacy_practice_attempt_idx
  ON attempts (legacy_practice_attempt_id)
  WHERE legacy_practice_attempt_id IS NOT NULL;

-- Marks sessions created for copied legacy attempts.
ALTER TABLE sessions ADD COLUMN legacy_source TEXT;

-- Counts recorded by the backfill script for each applied run.
CREATE TABLE IF NOT EXISTS merge_run_log (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('attempts', 'roles')),
  mode TEXT NOT NULL CHECK (mode IN ('dry_run', 'apply')),
  before_count INTEGER NOT NULL,
  after_count INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ok', 'failed')),
  recorded_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS merge_run_log_kind_recorded_idx
  ON merge_run_log (kind, recorded_at);
