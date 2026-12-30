PRAGMA foreign_keys = ON;

-- The live database already has account_profiles from the recorded 0003_admin_profile.sql.
-- Fresh databases do not have that file, so ensure the same table exists before the rebuild.
CREATE TABLE IF NOT EXISTS account_profiles (
  uid TEXT PRIMARY KEY REFERENCES users(uid),
  display_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Add the guardian role while preserving every existing account.
CREATE TABLE users_v2 (
  uid TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('student','guardian','reviewer','admin')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1))
);
INSERT INTO users_v2(uid,role,enabled) SELECT uid,role,enabled FROM users;

-- Rebuild the live-only profile table before dropping the old users table, so
-- the existing foreign key and rows are preserved.
CREATE TABLE account_profiles_v2 (
  uid TEXT PRIMARY KEY REFERENCES users_v2(uid),
  display_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
INSERT INTO account_profiles_v2(uid, display_name, created_at, updated_at)
SELECT uid, display_name, created_at, updated_at FROM account_profiles;

DROP TABLE account_profiles;
DROP TABLE users;
ALTER TABLE users_v2 RENAME TO users;
ALTER TABLE account_profiles_v2 RENAME TO account_profiles;

-- Every child profile names a primary guardian, so it always belongs to at
-- least one guardian account. The trigger also writes the link row.
CREATE TABLE child_profiles (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  primary_guardian_uid TEXT NOT NULL REFERENCES users(uid),
  learner_uid TEXT UNIQUE REFERENCES users(uid),
  created_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX child_profiles_primary_guardian ON child_profiles(primary_guardian_uid);

CREATE TABLE guardian_children (
  guardian_uid TEXT NOT NULL REFERENCES users(uid),
  child_id TEXT NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  linked_at TEXT NOT NULL,
  PRIMARY KEY (guardian_uid, child_id)
);
CREATE INDEX guardian_children_child ON guardian_children(child_id);

CREATE TRIGGER child_profile_guardian_link AFTER INSERT ON child_profiles BEGIN
  INSERT OR IGNORE INTO guardian_children(guardian_uid, child_id, linked_at)
  VALUES (NEW.primary_guardian_uid, NEW.id, NEW.created_at);
END;
