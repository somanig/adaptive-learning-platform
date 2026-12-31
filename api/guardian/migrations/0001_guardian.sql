-- Add-only guardian schema from docs/ARCHITECTURE.md section 5.3.
-- Owns guardian_links, consents and data_requests. Guardian link logic and
-- consent checks live in api/guardian. Do not run this migration by hand.
--
-- Overlap note: api/identity also defines a guardian_links table for role
-- checks. Both use guardian/link columns for the same relationship; merging
-- into one table is a later, separate decision.

CREATE TABLE IF NOT EXISTS guardian_links (
  id TEXT PRIMARY KEY,
  guardian_user_id TEXT,
  learner_id TEXT NOT NULL,
  link_code TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'active', 'revoked')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_guardian_links_guardian
  ON guardian_links(guardian_user_id, status);

CREATE INDEX IF NOT EXISTS idx_guardian_links_learner
  ON guardian_links(learner_id, status);

CREATE UNIQUE INDEX IF NOT EXISTS idx_guardian_links_code
  ON guardian_links(link_code)
  WHERE link_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS consents (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  guardian_user_id TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('practice', 'analytics', 'all')),
  version TEXT NOT NULL DEFAULT 'v1',
  granted_at TEXT NOT NULL DEFAULT (datetime('now')),
  withdrawn_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_consents_learner_guardian
  ON consents(learner_id, guardian_user_id, scope);

CREATE TABLE IF NOT EXISTS data_requests (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('export', 'delete')),
  requested_by TEXT NOT NULL,
  learner_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'done', 'failed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_data_requests_requester
  ON data_requests(requested_by, type, created_at);
