-- A class is a teacher-owned roster joined with a short code. The teacher
-- sees a learner's display name and level only, never answers or progress.
CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 60),
  join_code TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  closed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_classes_created_by
  ON classes (created_by, closed_at);

CREATE TABLE IF NOT EXISTS class_members (
  class_id TEXT NOT NULL,
  uid TEXT NOT NULL,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  left_at TEXT,
  PRIMARY KEY (class_id, uid)
);

CREATE INDEX IF NOT EXISTS idx_class_members_uid
  ON class_members (uid, left_at);
