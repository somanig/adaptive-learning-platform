-- Add-only learning engine schema from docs/ARCHITECTURE.md section 5.4.
-- Only the learning engine writes mastery. Do not run this migration by hand.
CREATE TABLE IF NOT EXISTS mastery (
  learner_id TEXT NOT NULL,
  objective_id TEXT NOT NULL,
  state TEXT NOT NULL,
  evidence_count INTEGER NOT NULL DEFAULT 0 CHECK (evidence_count >= 0),
  last_seen TEXT NOT NULL,
  next_review_at TEXT,
  strength REAL NOT NULL DEFAULT 0 CHECK (strength >= 0 AND strength <= 1),
  progress_json TEXT NOT NULL,
  PRIMARY KEY (learner_id, objective_id)
);

CREATE INDEX IF NOT EXISTS mastery_learner_next_review_idx
  ON mastery(learner_id, next_review_at);

-- Idempotency ledger: one row per applied attempt per learner.
CREATE TABLE IF NOT EXISTS mastery_applied_attempts (
  learner_id TEXT NOT NULL,
  attempt_id TEXT NOT NULL,
  applied_at TEXT NOT NULL,
  PRIMARY KEY (learner_id, attempt_id)
);
