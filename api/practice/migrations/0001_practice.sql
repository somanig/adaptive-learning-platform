-- Add-only practice schema from docs/ARCHITECTURE.md section 5.4.
-- Mastery is intentionally absent; only api/learning writes mastery.
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('practice', 'check', 'diagnostic')),
  objective_id TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ended_at TEXT
);
CREATE INDEX IF NOT EXISTS sessions_learner_started_idx ON sessions (learner_id, started_at);
CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  learner_id TEXT NOT NULL,
  item_id TEXT,
  generated_item_id TEXT,
  response TEXT NOT NULL,
  correct INTEGER NOT NULL CHECK (correct IN (0, 1)),
  time_ms INTEGER NOT NULL DEFAULT 0 CHECK (time_ms >= 0),
  hints_used INTEGER NOT NULL DEFAULT 0 CHECK (hints_used >= 0),
  misconception_code TEXT,
  at TEXT NOT NULL,
  CHECK ((item_id IS NOT NULL) <> (generated_item_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS attempts_learner_at_idx ON attempts (learner_id, at);
CREATE INDEX IF NOT EXISTS attempts_session_idx ON attempts (session_id);
CREATE TABLE IF NOT EXISTS misconception_events (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  objective_id TEXT NOT NULL,
  code TEXT NOT NULL,
  attempt_id TEXT NOT NULL UNIQUE REFERENCES attempts(id),
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS misconception_events_learner_objective_idx ON misconception_events (learner_id, objective_id);
