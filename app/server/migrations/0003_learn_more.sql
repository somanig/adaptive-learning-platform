-- Add-only migration: profile and role locking, practice methods, subjects,
-- video lessons, stories, pet shop, study circle, teacher view, updates, donations.

-- ---- profile, roles and role locking ---------------------------------------
ALTER TABLE users ADD COLUMN email TEXT;
ALTER TABLE users ADD COLUMN chosen_role TEXT;
ALTER TABLE users ADD COLUMN is_teacher INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX users_email_unique ON users (email) WHERE email IS NOT NULL;

-- The practice method a learner chose. session_type stays the mastery signal
-- ('practice' or 'check'); method records how the learner was practising.
ALTER TABLE attempts ADD COLUMN method TEXT NOT NULL DEFAULT 'practice';

-- ---- subjects ---------------------------------------------------------------
CREATE TABLE subjects (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  blurb TEXT NOT NULL,
  accent TEXT NOT NULL,
  sort INTEGER NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1
);

-- ---- video lessons ----------------------------------------------------------
CREATE TABLE lessons (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  level TEXT NOT NULL,
  objective_code TEXT,
  title TEXT NOT NULL,
  provider TEXT NOT NULL,
  url TEXT NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 5,
  blurb TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX lessons_subject_level ON lessons (subject, level);

-- ---- worked examples --------------------------------------------------------
CREATE TABLE worked_examples (
  id TEXT PRIMARY KEY,
  objective_code TEXT NOT NULL,
  subject TEXT NOT NULL,
  level TEXT NOT NULL,
  title TEXT NOT NULL,
  prompt TEXT NOT NULL,
  steps_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- ---- chill corner -----------------------------------------------------------
CREATE TABLE calm_sessions (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  seconds INTEGER NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX calm_sessions_student ON calm_sessions (student_id, at DESC);

-- ---- stories ----------------------------------------------------------------
CREATE TABLE stories (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  level TEXT NOT NULL,
  body TEXT NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 3,
  created_at TEXT NOT NULL
);

CREATE TABLE story_reads (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  story_id TEXT NOT NULL REFERENCES stories (id) ON DELETE CASCADE,
  answer_given TEXT,
  correct INTEGER,
  at TEXT NOT NULL
);
CREATE INDEX story_reads_student ON story_reads (student_id, at DESC);

-- ---- pet shop and coins -----------------------------------------------------
CREATE TABLE pets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  emoji TEXT NOT NULL,
  price INTEGER NOT NULL,
  blurb TEXT NOT NULL
);

CREATE TABLE owned_pets (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  pet_id TEXT NOT NULL REFERENCES pets (id),
  nickname TEXT,
  bought_at TEXT NOT NULL
);
CREATE INDEX owned_pets_student ON owned_pets (student_id, bought_at DESC);

CREATE TABLE coin_ledger (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX coin_ledger_student ON coin_ledger (student_id, at DESC);

-- ---- friends and study circle ----------------------------------------------
CREATE TABLE friendships (
  id TEXT PRIMARY KEY,
  requester_student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  addressee_student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined', 'removed')),
  created_at TEXT NOT NULL,
  responded_at TEXT
);
CREATE UNIQUE INDEX friendships_pair ON friendships (requester_student_id, addressee_student_id);

CREATE TABLE study_rooms (
  id TEXT PRIMARY KEY,
  owner_student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  goal TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  closed_at TEXT
);

CREATE TABLE study_room_members (
  room_id TEXT NOT NULL REFERENCES study_rooms (id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL,
  PRIMARY KEY (room_id, student_id)
);

CREATE TABLE study_room_messages (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES study_rooms (id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX study_room_messages_room ON study_room_messages (room_id, at DESC);

-- ---- teacher view -----------------------------------------------------------
CREATE TABLE class_links (
  id TEXT PRIMARY KEY,
  teacher_user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('active', 'revoked')),
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX class_links_pair ON class_links (teacher_user_id, student_id);

-- ---- updates and announcements ---------------------------------------------
CREATE TABLE announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  audience TEXT NOT NULL CHECK (audience IN ('all', 'students', 'parents', 'teachers')),
  kind TEXT NOT NULL CHECK (kind IN ('update', 'upcoming')),
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  author_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX announcements_audience ON announcements (audience, starts_at DESC);

-- ---- donations --------------------------------------------------------------
CREATE TABLE donations (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  supporter_name TEXT NOT NULL,
  supporter_email TEXT,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'SGD',
  message TEXT,
  status TEXT NOT NULL CHECK (status IN ('recorded', 'cancelled')),
  at TEXT NOT NULL
);
