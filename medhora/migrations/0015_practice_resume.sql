-- Add-only saved practice place for pause and resume (TASK-077).
-- One row per child: the task they had open, the hint steps they had shown and
-- the answer they had typed. The worker writes and reads it; a finished lesson
-- deletes the row. This migration never drops or changes an existing table.
CREATE TABLE IF NOT EXISTS practice_resume (
  uid TEXT PRIMARY KEY,
  curriculum_id TEXT NOT NULL,
  method TEXT NOT NULL,
  question_number INTEGER NOT NULL DEFAULT 1 CHECK (question_number >= 1),
  attempt_id TEXT NOT NULL,
  guided_step INTEGER NOT NULL DEFAULT 0 CHECK (guided_step >= 0),
  answer_draft TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
