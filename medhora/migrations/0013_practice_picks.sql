-- Each adaptive pick the engine makes, with the reason it gave (TASK-058).
-- Add-only: written by the worker when a student starts an adaptive session and
-- read back by the parent view. No existing table changes here.
CREATE TABLE IF NOT EXISTS practice_picks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid TEXT NOT NULL,
  curriculum_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  topic TEXT NOT NULL,
  objective_code TEXT NOT NULL,
  rule_id TEXT NOT NULL CHECK (
    rule_id IN ('revisit_due', 'needs_work', 'new_objective', 'keep_strong')
  ),
  reason TEXT NOT NULL,
  parent_reason TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_practice_picks_uid_created
  ON practice_picks (uid, created_at);
