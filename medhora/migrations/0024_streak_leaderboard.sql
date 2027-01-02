-- Streak leaderboard (TASK-119). Add-only: this migration creates one table
-- and never drops or renames one.
--
-- One row per learner whose parent chose to show the child on the board, with
-- the display name that parent typed. The board itself is computed from
-- practice_attempts, so no streak, score or answer is stored or changed here.
-- A revoked row stays behind so the parent's decision can be seen, and the
-- board only reads rows that are not revoked.
CREATE TABLE IF NOT EXISTS leaderboard_opt_ins (
  learner_id TEXT PRIMARY KEY,
  guardian_user_id TEXT NOT NULL,
  display_name TEXT NOT NULL CHECK (length(trim(display_name)) BETWEEN 2 AND 20),
  opted_in_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_leaderboard_opt_ins_active
  ON leaderboard_opt_ins (revoked_at);
