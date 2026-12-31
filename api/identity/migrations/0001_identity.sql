-- Add-only identity schema. Passwords and credential material are never stored here.
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('student', 'guardian', 'admin')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS guardian_links (
  guardian_id TEXT NOT NULL REFERENCES profiles(id),
  child_id TEXT NOT NULL REFERENCES profiles(id),
  linked_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (guardian_id, child_id),
  CHECK (guardian_id <> child_id)
);

CREATE INDEX IF NOT EXISTS idx_guardian_links_child
  ON guardian_links(child_id, guardian_id);
