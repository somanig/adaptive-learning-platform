-- TASK-036: student reports about served questions for the reviewer queue.
-- Add-only. No learner id, name, email, age or free text is stored.

CREATE TABLE IF NOT EXISTS question_reports (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL,
  objective_id TEXT,
  reason TEXT NOT NULL CHECK (reason IN ('wrong_answer','unclear_question','typo_or_broken','not_the_topic','unsafe_or_unkind')),
  status TEXT NOT NULL CHECK (status IN ('open','closed')),
  at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS question_reports_status_at
  ON question_reports(status, at DESC);
