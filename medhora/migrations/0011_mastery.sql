-- Add-only mastery rows for the student progress page (TASK-037).
-- Only the learning engine writes mastery. The worker reads it to show the
-- child-facing label and the next review date. This migration never drops or
-- changes an existing table.
CREATE TABLE IF NOT EXISTS mastery (
  learner_id TEXT NOT NULL,
  objective_id TEXT NOT NULL,
  state TEXT NOT NULL,
  evidence_count INTEGER NOT NULL DEFAULT 0 CHECK (evidence_count >= 0),
  last_seen TEXT NOT NULL,
  next_review_at TEXT,
  strength REAL NOT NULL DEFAULT 0 CHECK (strength >= 0 AND strength <= 1),
  progress_json TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY (learner_id, objective_id)
);

CREATE INDEX IF NOT EXISTS idx_mastery_learner_next_review
  ON mastery (learner_id, next_review_at);
