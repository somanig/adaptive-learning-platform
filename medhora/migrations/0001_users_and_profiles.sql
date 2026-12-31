-- Users and core roles.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT,
  role TEXT NOT NULL CHECK (role IN ('student', 'parent', 'admin')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS student_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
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

CREATE TABLE IF NOT EXISTS parent_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS parent_child_relationships (
  id TEXT PRIMARY KEY,
  parent_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  child_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  relationship TEXT NOT NULL DEFAULT 'parent' CHECK (
    relationship IN ('parent', 'guardian', 'other')
  ),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (parent_user_id, child_user_id),
  CHECK (parent_user_id <> child_user_id)
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_student_profiles_level ON student_profiles(primary_level);
CREATE INDEX IF NOT EXISTS idx_parent_child_parent ON parent_child_relationships(parent_user_id);
CREATE INDEX IF NOT EXISTS idx_parent_child_child ON parent_child_relationships(child_user_id);
