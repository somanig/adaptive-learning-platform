CREATE TABLE IF NOT EXISTS practice_attempts (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  curriculum_id TEXT NOT NULL,
  question_json TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  answer_text TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('correct','incorrect','skipped')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_practice_attempts_uid_created
  ON practice_attempts (uid, created_at);

CREATE INDEX IF NOT EXISTS idx_practice_attempts_curriculum
  ON practice_attempts (curriculum_id);
