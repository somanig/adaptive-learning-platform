PRAGMA foreign_keys = ON;

-- A request record is kept without the child identifier or child content after
-- completion. The audit record stores only counts and actor/timestamp data.
CREATE TABLE deletion_requests (
  id TEXT PRIMARY KEY,
  child_id TEXT,
  requested_by TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','completed')),
  requested_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX deletion_requests_status ON deletion_requests(status, requested_at);

CREATE TABLE deletion_audit (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE,
  performed_by TEXT NOT NULL,
  performed_at TEXT NOT NULL,
  details_json TEXT NOT NULL
);
