-- MEDHORA app schema. Add-only: later changes arrive as new migration files.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('admin', 'reviewer', 'guardian', 'student')),
  display_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  passcode_hash TEXT NOT NULL,
  passcode_salt TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  is_test INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE students (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  level TEXT NOT NULL CHECK (level IN ('P1', 'P2', 'P3', 'P4', 'P5', 'P6')),
  is_test INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE link_codes (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('active', 'used', 'revoked')),
  created_at TEXT NOT NULL,
  used_at TEXT
);

CREATE TABLE guardian_links (
  id TEXT PRIMARY KEY,
  guardian_user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('active', 'revoked')),
  created_at TEXT NOT NULL,
  revoked_at TEXT
);
CREATE UNIQUE INDEX guardian_links_pair ON guardian_links (guardian_user_id, student_id);

CREATE TABLE consents (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  guardian_user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('practice', 'all', 'tutor')),
  status TEXT NOT NULL CHECK (status IN ('granted', 'withdrawn')),
  granted_at TEXT,
  withdrawn_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX consents_student ON consents (student_id, scope, created_at DESC);

CREATE TABLE topics (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  level TEXT NOT NULL,
  strand TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'in_review', 'approved', 'released', 'withdrawn')),
  created_at TEXT NOT NULL
);

CREATE TABLE objectives (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL REFERENCES topics (id),
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  level TEXT NOT NULL,
  strand TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'in_review', 'approved', 'released', 'withdrawn')),
  created_at TEXT NOT NULL
);
CREATE INDEX objectives_topic ON objectives (topic_id, created_at);

CREATE TABLE templates (
  id TEXT PRIMARY KEY,
  objective_id TEXT NOT NULL,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'approved', 'withdrawn')),
  approved_by TEXT,
  approved_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX templates_objective_status ON templates (objective_id, status);

CREATE TABLE questions (
  id TEXT PRIMARY KEY,
  topic_id TEXT,
  objective_id TEXT NOT NULL,
  level TEXT NOT NULL,
  strand TEXT NOT NULL,
  stem TEXT NOT NULL,
  answer TEXT NOT NULL,
  distractors_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL CHECK (
    status IN ('draft', 'in_review', 'approved', 'released', 'withdrawn', 'generated')
  ),
  source TEXT NOT NULL CHECK (source IN ('bank', 'template')),
  template_name TEXT,
  template_version TEXT,
  params_json TEXT,
  served_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX questions_objective_status ON questions (objective_id, status);

CREATE TABLE attempts (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  objective_id TEXT NOT NULL,
  given_answer TEXT NOT NULL,
  correct INTEGER NOT NULL,
  at TEXT NOT NULL,
  session_type TEXT NOT NULL CHECK (session_type IN ('practice', 'check')),
  mode TEXT NOT NULL CHECK (mode IN ('generated', 'bank')),
  hints_used INTEGER NOT NULL DEFAULT 0,
  difficulty INTEGER NOT NULL DEFAULT 2
);
CREATE UNIQUE INDEX attempts_student_attempt ON attempts (student_id, attempt_id);
CREATE INDEX attempts_student_at ON attempts (student_id, at DESC);

CREATE TABLE mastery (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  objective_id TEXT NOT NULL,
  level TEXT NOT NULL,
  state TEXT NOT NULL,
  evidence_count INTEGER NOT NULL,
  last_seen TEXT NOT NULL,
  next_review_at TEXT,
  updated_at TEXT NOT NULL,
  progress_json TEXT NOT NULL
);
CREATE UNIQUE INDEX mastery_student_objective ON mastery (student_id, objective_id);

CREATE TABLE processed_attempts (
  student_id TEXT NOT NULL,
  attempt_id TEXT NOT NULL,
  processed_at TEXT NOT NULL,
  PRIMARY KEY (student_id, attempt_id)
);

CREATE TABLE review_decisions (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL UNIQUE,
  reviewer_user_id TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected')),
  note TEXT,
  at TEXT NOT NULL
);

CREATE TABLE releases (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('topic', 'objective')),
  target_id TEXT NOT NULL,
  actor_user_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('released', 'withdrawn')),
  at TEXT NOT NULL
);
CREATE INDEX releases_target ON releases (target_type, target_id, at DESC);

CREATE TABLE question_reports (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  dedupe_key TEXT NOT NULL UNIQUE,
  at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open'
);

CREATE TABLE audit_log (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  at TEXT NOT NULL
);

CREATE TABLE feature_flags (
  name TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL,
  scope_type TEXT NOT NULL DEFAULT 'global',
  scope_id TEXT,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE tutor_exchanges (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  question_id TEXT,
  prompt TEXT NOT NULL,
  reply TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX tutor_exchanges_student ON tutor_exchanges (student_id, at DESC);

CREATE TABLE data_requests (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('export', 'delete')),
  student_id TEXT NOT NULL,
  guardian_user_id TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  completed_at TEXT
);
