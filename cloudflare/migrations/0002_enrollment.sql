CREATE TABLE IF NOT EXISTS bootstrap_admin (
  singleton INTEGER PRIMARY KEY CHECK (singleton=1), email TEXT, claimed_uid TEXT
);
CREATE TABLE IF NOT EXISTS enrollment_requests (
  uid TEXT PRIMARY KEY, email TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('pending','approved','denied')),
  created_at TEXT NOT NULL, decided_at TEXT, decided_by TEXT
);
CREATE INDEX IF NOT EXISTS enrollment_requests_status ON enrollment_requests(status,created_at);
