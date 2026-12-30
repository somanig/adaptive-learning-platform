PRAGMA foreign_keys = ON;

-- Daily operational counters for a free-plan deployment. One row per UTC day.
-- The Worker updates this row in the background after API responses, so normal
-- requests do not wait for the counter write.
CREATE TABLE IF NOT EXISTS ops_daily_counters (
  day TEXT PRIMARY KEY,
  requests INTEGER NOT NULL DEFAULT 0 CHECK (requests >= 0),
  errors INTEGER NOT NULL DEFAULT 0 CHECK (errors >= 0),
  updated_at TEXT NOT NULL
);

-- Make the latest successful answer write cheap to read for the health endpoint.
CREATE INDEX IF NOT EXISTS attempts_created_at ON attempts(created_at);
