-- One canonical points wallet and ledger (TASK-115 core), plus the saved state
-- for the four student areas: Chill corner, Stories, Pet shop and Study circle.
-- Add-only: this migration creates tables and never drops or renames one.

-- Authoritative balance per learner. Every change is written together with a
-- points_ledger row in one transaction, so the balance can always be rebuilt
-- from the ledger.
CREATE TABLE IF NOT EXISTS points_wallet (
  uid TEXT PRIMARY KEY,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  lifetime_earned INTEGER NOT NULL DEFAULT 0 CHECK (lifetime_earned >= 0),
  lifetime_spent INTEGER NOT NULL DEFAULT 0 CHECK (lifetime_spent >= 0),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Append-only record of every award and every deduction. The natural key
-- (uid, source, source_ref) is what stops a repeated request or a page refresh
-- from awarding or charging twice.
CREATE TABLE IF NOT EXISTS points_ledger (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('earn', 'spend')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  source TEXT NOT NULL CHECK (source IN ('practice', 'chill', 'stories', 'pets', 'study')),
  source_ref TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (uid, source, source_ref)
);

CREATE INDEX IF NOT EXISTS idx_points_ledger_uid_created
  ON points_ledger (uid, created_at DESC);

-- Chill corner: a paid game session is opened on the server, then completed
-- with the move and score evidence the server checks before any reward.
CREATE TABLE IF NOT EXISTS chill_sessions (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  activity_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'completed', 'abandoned')),
  moves INTEGER NOT NULL DEFAULT 0 CHECK (moves >= 0),
  score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0),
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_chill_sessions_uid_started
  ON chill_sessions (uid, started_at DESC);

-- One row per activity per Singapore day, so a calm activity pays out once a day.
CREATE TABLE IF NOT EXISTS chill_completions (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  activity_id TEXT NOT NULL,
  day TEXT NOT NULL,
  points_awarded INTEGER NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
  completed_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (uid, activity_id, day)
);

-- Stories: unlock, reading position and completion per chapter.
CREATE TABLE IF NOT EXISTS story_progress (
  uid TEXT NOT NULL,
  story_id TEXT NOT NULL,
  unlocked_at TEXT,
  furthest_paragraph INTEGER NOT NULL DEFAULT 0 CHECK (furthest_paragraph >= 0),
  completed_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (uid, story_id)
);

-- Pet shop: owned pets, the care state of each pet, and the item inventory.
CREATE TABLE IF NOT EXISTS pet_ownership (
  uid TEXT NOT NULL,
  pet_id TEXT NOT NULL,
  pet_name TEXT NOT NULL,
  happiness INTEGER NOT NULL DEFAULT 70 CHECK (happiness BETWEEN 0 AND 100),
  last_cared_at TEXT,
  adopted_at TEXT NOT NULL DEFAULT (datetime('now')),
  is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
  PRIMARY KEY (uid, pet_id)
);

CREATE TABLE IF NOT EXISTS pet_inventory (
  uid TEXT NOT NULL,
  item_id TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  equipped INTEGER NOT NULL DEFAULT 0 CHECK (equipped IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (uid, item_id)
);

CREATE TABLE IF NOT EXISTS pet_care_log (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  pet_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('feed', 'play', 'rest', 'groom')),
  item_id TEXT,
  happiness_after INTEGER NOT NULL CHECK (happiness_after BETWEEN 0 AND 100),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_pet_care_log_uid_created
  ON pet_care_log (uid, created_at DESC);

-- Study circle: a teacher-created class group joined with a join code. Members
-- see aggregate effort only, never another learner's answers or progress.
CREATE TABLE IF NOT EXISTS study_circles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 60),
  join_code TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  closed_at TEXT
);

CREATE TABLE IF NOT EXISTS study_circle_members (
  circle_id TEXT NOT NULL,
  uid TEXT NOT NULL,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  left_at TEXT,
  PRIMARY KEY (circle_id, uid)
);

CREATE INDEX IF NOT EXISTS idx_study_circle_members_uid
  ON study_circle_members (uid);

CREATE TABLE IF NOT EXISTS study_sessions (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  circle_id TEXT,
  topic TEXT NOT NULL,
  goal_minutes INTEGER NOT NULL CHECK (goal_minutes BETWEEN 5 AND 60),
  status TEXT NOT NULL CHECK (status IN ('active', 'completed', 'abandoned')),
  minutes INTEGER NOT NULL DEFAULT 0 CHECK (minutes >= 0),
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_study_sessions_uid_started
  ON study_sessions (uid, started_at DESC);

-- Preset cheers only. There is no free text, no recipient and no private chat.
CREATE TABLE IF NOT EXISTS study_circle_cheers (
  id TEXT PRIMARY KEY,
  circle_id TEXT NOT NULL,
  from_uid TEXT NOT NULL,
  message_id TEXT NOT NULL,
  day TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (circle_id, from_uid, day)
);
