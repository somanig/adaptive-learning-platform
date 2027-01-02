-- Add-only table for the tutor module. Not run by TASK-020.
-- The exchange log holds no child data: no learner id, name, email, age,
-- message text or answer. request_id is a per-call id from the caller.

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
