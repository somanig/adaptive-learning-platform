-- Add-only starting levels for the new-student starting check (TASK-057).
-- One row per objective the check covered. The difficulty band and the practice
-- method come from the learning engine; this table only remembers the result so
-- practice can start from it. Nothing here is dropped or changed.
CREATE TABLE IF NOT EXISTS starting_levels (
  uid TEXT NOT NULL,
  curriculum_id TEXT NOT NULL,
  difficulty_band TEXT NOT NULL CHECK (difficulty_band IN ('foundational', 'standard', 'stretch')),
  practice_method TEXT NOT NULL,
  correct INTEGER NOT NULL CHECK (correct IN (0, 1)),
  source TEXT NOT NULL DEFAULT 'starting_check',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (uid, curriculum_id)
);

CREATE INDEX IF NOT EXISTS idx_starting_levels_uid
  ON starting_levels (uid, created_at);
