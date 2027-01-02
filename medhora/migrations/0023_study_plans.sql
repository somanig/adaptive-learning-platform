-- TASK-105. A student picks a focus and the app builds a plan from the engine.
-- The plan is stored as it was shown, so reopening the page shows the same plan
-- rather than a new one that has quietly changed under the student.
CREATE TABLE IF NOT EXISTS study_plans (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  focus_kind TEXT NOT NULL CHECK (focus_kind IN ('subject', 'topic')),
  focus_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  steps_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS study_plans_uid_created ON study_plans (uid, created_at);
