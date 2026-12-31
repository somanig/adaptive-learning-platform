CREATE TABLE IF NOT EXISTS practice_questions (
  attempt_id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  curriculum_id TEXT NOT NULL,
  question_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_practice_questions_uid
  ON practice_questions (uid);
