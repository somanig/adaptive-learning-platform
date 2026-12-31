-- Practice module tables from docs/ARCHITECTURE.md section 5.4.
-- Mastery is written only by the learning engine and is intentionally absent here.

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('practice', 'check', 'diagnostic')),
  objective_id TEXT NOT NULL,
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  ended_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessions_learner_started
  ON sessions(learner_id, started_at);

CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  learner_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  response TEXT NOT NULL,
  correct INTEGER NOT NULL CHECK (correct IN (0, 1)),
  time_ms INTEGER NOT NULL DEFAULT 0,
  hints_used INTEGER NOT NULL DEFAULT 0,
  misconception_code TEXT,
  at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_attempts_learner_at
  ON attempts(learner_id, at);

CREATE INDEX IF NOT EXISTS idx_attempts_session
  ON attempts(session_id);

CREATE TABLE IF NOT EXISTS misconception_events (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  objective_id TEXT NOT NULL,
  code TEXT NOT NULL,
  attempt_id TEXT NOT NULL REFERENCES attempts(id),
  at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_misconception_events_learner
  ON misconception_events(learner_id, objective_id);
