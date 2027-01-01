-- Add-only adapter-owned tables for the guardian and admin Turso adapters.
-- TASK-022. Never run this migration by hand.
--
-- Names are prefixed so they do not reuse pilot or module table names with a
-- different shape: guardian_links (api/identity and api/guardian), consents,
-- data_requests, users, topics and releases already exist elsewhere.

CREATE TABLE IF NOT EXISTS guardian_family_links (
  id TEXT PRIMARY KEY,
  guardian_user_id TEXT,
  learner_id TEXT NOT NULL,
  link_code TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'active', 'revoked')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_guardian_family_links_guardian
  ON guardian_family_links(guardian_user_id, status);
CREATE INDEX IF NOT EXISTS idx_guardian_family_links_learner
  ON guardian_family_links(learner_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_guardian_family_links_code
  ON guardian_family_links(link_code)
  WHERE link_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS guardian_consent_records (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  guardian_user_id TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('practice', 'analytics', 'all')),
  version TEXT NOT NULL,
  granted_at TEXT NOT NULL,
  withdrawn_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_guardian_consent_records_learner
  ON guardian_consent_records(learner_id, guardian_user_id, scope);

CREATE TABLE IF NOT EXISTS guardian_data_requests (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('export', 'delete')),
  requested_by TEXT NOT NULL,
  learner_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'done', 'failed')),
  created_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS guardian_learner_profiles (
  learner_id TEXT PRIMARY KEY,
  persona TEXT,
  full_name TEXT,
  age INTEGER,
  primary_level INTEGER,
  maths_pathway TEXT,
  created_at TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS guardian_learner_attempts (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  curriculum_id TEXT,
  difficulty TEXT,
  answer_text TEXT,
  outcome TEXT,
  created_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_guardian_learner_attempts_learner
  ON guardian_learner_attempts(learner_id, created_at);

CREATE TABLE IF NOT EXISTS guardian_learner_accounts (
  learner_id TEXT PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS platform_users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL,
  enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_topics (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  pathway TEXT NOT NULL,
  digest TEXT NOT NULL,
  question_count INTEGER NOT NULL CHECK (question_count >= 0)
);

CREATE TABLE IF NOT EXISTS admin_review_queue_items (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL,
  ordinal INTEGER NOT NULL,
  purpose TEXT NOT NULL,
  prompt TEXT NOT NULL,
  answer TEXT NOT NULL,
  digest TEXT NOT NULL,
  review_pass INTEGER NOT NULL,
  valid INTEGER NOT NULL CHECK (valid IN (0, 1)),
  publication_status TEXT NOT NULL,
  quarantine_status TEXT NOT NULL,
  requires_human_review INTEGER NOT NULL CHECK (requires_human_review IN (0, 1)),
  answer_self_check_passed INTEGER NOT NULL CHECK (answer_self_check_passed IN (0, 1))
);

CREATE INDEX IF NOT EXISTS idx_admin_review_queue_items_topic
  ON admin_review_queue_items(topic_id, ordinal);

CREATE TABLE IF NOT EXISTS admin_review_decisions (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  dimension TEXT NOT NULL CHECK (dimension IN ('curriculum', 'mathematics', 'hintSafety')),
  digest TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approve', 'changes_requested')),
  note TEXT NOT NULL,
  at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_review_decisions_item
  ON admin_review_decisions(topic_id, item_id, dimension, actor_id);

CREATE TABLE IF NOT EXISTS admin_releases (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('release', 'withdraw')),
  topic_id TEXT NOT NULL,
  digest TEXT,
  actor_id TEXT NOT NULL,
  at TEXT NOT NULL,
  note TEXT,
  item_count INTEGER NOT NULL CHECK (item_count >= 0),
  approved_count INTEGER NOT NULL CHECK (approved_count >= 0),
  active INTEGER NOT NULL CHECK (active IN (0, 1))
);

CREATE INDEX IF NOT EXISTS idx_admin_releases_topic
  ON admin_releases(topic_id, active);
