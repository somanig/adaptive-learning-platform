-- Signed-in MEDHORA onboarding profile. This is an application profile,
-- separate from platform authorisation roles and stored in the shared Turso DB.
CREATE TABLE IF NOT EXISTS medhora_profiles (
  uid TEXT PRIMARY KEY,
  persona TEXT NOT NULL CHECK (persona IN ('student', 'parent', 'teacher')),
  full_name TEXT NOT NULL CHECK (length(trim(full_name)) BETWEEN 1 AND 100),
  age INTEGER NOT NULL CHECK (age BETWEEN 5 AND 120),
  primary_level INTEGER NOT NULL CHECK (primary_level BETWEEN 1 AND 6),
  maths_pathway TEXT CHECK (
    maths_pathway IS NULL OR maths_pathway IN ('standard', 'foundation')
  ),
  practise_as_student INTEGER NOT NULL DEFAULT 0 CHECK (practise_as_student IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (
    (primary_level BETWEEN 1 AND 4 AND maths_pathway IS NULL)
    OR (primary_level BETWEEN 5 AND 6 AND maths_pathway IN ('standard', 'foundation'))
  )
);

CREATE INDEX IF NOT EXISTS idx_medhora_profiles_level_pathway
  ON medhora_profiles(primary_level, maths_pathway);
