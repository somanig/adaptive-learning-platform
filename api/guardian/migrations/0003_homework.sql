-- TASK-089. A parent assigns a released topic to their own child with a due date.
-- One row per assignment. The topic title is copied at assignment time so the
-- child's list still reads correctly if the topic is later renamed or withdrawn.

CREATE TABLE IF NOT EXISTS homework_assignments (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  guardian_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  topic_title TEXT NOT NULL,
  assigned_at TEXT NOT NULL,
  due_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'done')),
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_homework_assignments_learner
  ON homework_assignments (learner_id, status, due_at);
