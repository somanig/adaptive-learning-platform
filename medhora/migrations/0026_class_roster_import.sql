-- TASK-101. A teacher imports a class list before the children have accounts, so
-- each row becomes a roster entry with its own short code. The child claims the
-- entry with that code and lands in the class; nothing about the child but the
-- label the teacher typed is stored here.
CREATE TABLE IF NOT EXISTS class_roster_entries (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL,
  label TEXT NOT NULL,
  join_code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  claimed_by TEXT,
  claimed_at TEXT
);

CREATE INDEX IF NOT EXISTS class_roster_entries_class ON class_roster_entries (class_id, created_at);
