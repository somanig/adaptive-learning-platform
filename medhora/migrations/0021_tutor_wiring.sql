-- Add-only tables for the tutor entry (TASK-050).
-- Nothing here is dropped or changed, and nothing is written until the tutor flag
-- is on and a guardian has granted the tutor scope.

-- The tutor keeps its own consent scope, separate from practice and analytics, so
-- a guardian can allow tutor hints without widening anything else. The consents
-- table only accepts practice, analytics and all, so this is its own table.
CREATE TABLE IF NOT EXISTS tutor_consents (
  learner_id TEXT NOT NULL,
  guardian_user_id TEXT NOT NULL,
  granted_at TEXT NOT NULL DEFAULT (datetime('now')),
  withdrawn_at TEXT,
  PRIMARY KEY (learner_id, guardian_user_id)
);

CREATE INDEX IF NOT EXISTS idx_tutor_consents_learner
  ON tutor_consents (learner_id, withdrawn_at);

-- The exchange log from api/tutor/migrations/0001_tutor.sql, applied here so the
-- Worker can write one line per tutor call. It holds no child data: no learner
-- id, name, email, age, message text or answer. request_id is a per-call id.
CREATE TABLE IF NOT EXISTS tutor_exchanges (
  id TEXT PRIMARY KEY,
  at TEXT NOT NULL,
  request_id TEXT NOT NULL,
  intent TEXT NOT NULL,
  hint_level INTEGER NOT NULL,
  status TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  model_version TEXT NOT NULL,
  was_blocked INTEGER NOT NULL DEFAULT 0,
  was_fallback INTEGER NOT NULL DEFAULT 0,
  pii_redacted INTEGER NOT NULL DEFAULT 0,
  distress_detected INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_tutor_exchanges_at ON tutor_exchanges (at);
CREATE INDEX IF NOT EXISTS idx_tutor_exchanges_request ON tutor_exchanges (request_id);
