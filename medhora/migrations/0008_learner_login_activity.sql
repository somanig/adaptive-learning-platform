-- Minimal learner sign-in history for guardian-visible activity summaries.
-- No IP address, device fingerprint, email or session token is stored.
CREATE TABLE IF NOT EXISTS learner_login_activity (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  signed_in_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_learner_login_activity_recent
  ON learner_login_activity (learner_id, signed_in_at DESC);
