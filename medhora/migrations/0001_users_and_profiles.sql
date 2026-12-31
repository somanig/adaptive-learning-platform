-- Medhora shares ONE Turso database with the rest of the platform.
-- Accounts live in the platform users table (uid, role, enabled).
-- On a fresh database this creates the same shape. On the shared database
-- it is a no-op because the table already exists.
CREATE TABLE IF NOT EXISTS users (
  uid TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('student', 'parent', 'guardian', 'reviewer', 'admin')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1))
);

CREATE TABLE IF NOT EXISTS account_profiles (
  uid TEXT PRIMARY KEY REFERENCES users(uid),
  display_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS student_profiles (
  uid TEXT PRIMARY KEY REFERENCES users(uid) ON DELETE CASCADE,
  primary_level INTEGER NOT NULL CHECK (primary_level BETWEEN 1 AND 6),
  maths_pathway TEXT CHECK (
    maths_pathway IS NULL
    OR maths_pathway IN ('standard', 'foundation')
  ),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (
    (primary_level < 5 AND maths_pathway IS NULL)
    OR (primary_level >= 5)
  )
);

CREATE INDEX IF NOT EXISTS idx_student_profiles_level ON student_profiles(primary_level);
