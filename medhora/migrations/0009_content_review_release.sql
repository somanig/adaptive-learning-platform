-- Add-only schema for the ported pilot content review, sign-off, release gate
-- and enrollment bootstrap features. Safe on the shared database: every
-- statement is idempotent (IF NOT EXISTS) and no table or column is altered.
-- The live database already has these tables from the pilot migrations; on a
-- fresh local database this file creates the same shape.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS topics (
  id TEXT PRIMARY KEY,
  objective_id TEXT NOT NULL UNIQUE,
  digest TEXT NOT NULL,
  objective_json TEXT NOT NULL,
  question_count INTEGER NOT NULL,
  release_digest TEXT,
  published_by TEXT,
  published_at TEXT
);

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL REFERENCES topics(id),
  digest TEXT NOT NULL,
  ordinal INTEGER NOT NULL,
  purpose TEXT NOT NULL,
  difficulty INTEGER NOT NULL,
  public_json TEXT NOT NULL,
  private_json TEXT NOT NULL,
  review_json TEXT NOT NULL,
  valid INTEGER NOT NULL CHECK (valid IN (0, 1)),
  example INTEGER NOT NULL CHECK (example IN (0, 1)),
  content_review_pass INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS questions_topic_purpose ON questions(topic_id, purpose, ordinal);
CREATE INDEX IF NOT EXISTS questions_topic_ordinal ON questions(topic_id, ordinal, digest);

CREATE TABLE IF NOT EXISTS reviews (
  question_id TEXT NOT NULL REFERENCES questions(id),
  dimension TEXT NOT NULL CHECK (dimension IN ('curriculum', 'mathematics', 'hintSafety')),
  digest TEXT NOT NULL,
  uid TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approve', 'changes_requested')),
  note TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (question_id, dimension, uid)
);

CREATE INDEX IF NOT EXISTS reviews_question_digest ON reviews(question_id, digest, dimension, decision, uid);
CREATE INDEX IF NOT EXISTS reviews_topic_digest ON reviews(digest, dimension, decision, uid);

CREATE TABLE IF NOT EXISTS review_events (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL,
  question_id TEXT,
  uid TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT NOT NULL,
  at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS review_events_topic ON review_events(topic_id, at);

CREATE TABLE IF NOT EXISTS question_signoffs (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL REFERENCES topics(id),
  question_id TEXT NOT NULL REFERENCES questions(id),
  review_pass INTEGER NOT NULL CHECK (review_pass >= 1),
  content_hash TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected')),
  comment TEXT NOT NULL,
  reviewer_uid TEXT NOT NULL REFERENCES users(uid),
  created_at TEXT NOT NULL,
  UNIQUE (question_id, review_pass)
);

CREATE INDEX IF NOT EXISTS question_signoffs_topic ON question_signoffs(topic_id, review_pass, decision);
CREATE INDEX IF NOT EXISTS question_signoffs_question_pass ON question_signoffs(question_id, review_pass);

CREATE TABLE IF NOT EXISTS release_audit (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('release', 'withdraw')),
  topic_id TEXT NOT NULL REFERENCES topics(id),
  digest TEXT,
  actor_uid TEXT NOT NULL REFERENCES users(uid),
  acted_at TEXT NOT NULL,
  note TEXT,
  details_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS release_audit_topic ON release_audit(topic_id, acted_at);
CREATE INDEX IF NOT EXISTS release_audit_batch ON release_audit(batch_id);

CREATE TABLE IF NOT EXISTS bootstrap_admin (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  email TEXT,
  claimed_uid TEXT
);

CREATE TABLE IF NOT EXISTS enrollment_requests (
  uid TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'denied')),
  created_at TEXT NOT NULL,
  decided_at TEXT,
  decided_by TEXT
);

CREATE INDEX IF NOT EXISTS enrollment_requests_status ON enrollment_requests(status, created_at);

-- Triggers match the live pilot database. IF NOT EXISTS keeps them idempotent.

CREATE TRIGGER IF NOT EXISTS review_insert_audit AFTER INSERT ON reviews BEGIN
  INSERT INTO review_events VALUES(lower(hex(randomblob(16))),
    (SELECT topic_id FROM questions WHERE id = NEW.question_id), NEW.question_id, NEW.uid, 'review',
    json_object('dimension', NEW.dimension, 'decision', NEW.decision, 'note', NEW.note, 'digest', NEW.digest), NEW.updated_at);
END;

CREATE TRIGGER IF NOT EXISTS review_update_audit AFTER UPDATE ON reviews BEGIN
  INSERT INTO review_events VALUES(lower(hex(randomblob(16))),
    (SELECT topic_id FROM questions WHERE id = NEW.question_id), NEW.question_id, NEW.uid, 'review',
    json_object('dimension', NEW.dimension, 'decision', NEW.decision, 'note', NEW.note, 'digest', NEW.digest), NEW.updated_at);
END;

CREATE TRIGGER IF NOT EXISTS release_audit AFTER UPDATE OF release_digest ON topics
WHEN NEW.release_digest IS NOT NULL AND NEW.release_digest != COALESCE(OLD.release_digest, '') BEGIN
  INSERT INTO review_events VALUES(lower(hex(randomblob(16))), NEW.id, NULL, NEW.published_by, 'publish',
    json_object('digest', NEW.release_digest), NEW.published_at);
END;

CREATE TRIGGER IF NOT EXISTS review_insert_withdraw AFTER INSERT ON reviews BEGIN
  UPDATE topics SET release_digest = NULL, published_by = NULL, published_at = NULL
  WHERE id = (SELECT topic_id FROM questions WHERE id = NEW.question_id);
END;

CREATE TRIGGER IF NOT EXISTS review_update_withdraw AFTER UPDATE ON reviews BEGIN
  UPDATE topics SET release_digest = NULL, published_by = NULL, published_at = NULL
  WHERE id = (SELECT topic_id FROM questions WHERE id = NEW.question_id);
END;

CREATE TRIGGER IF NOT EXISTS review_delete_withdraw AFTER DELETE ON reviews BEGIN
  UPDATE topics SET release_digest = NULL, published_by = NULL, published_at = NULL
  WHERE id = (SELECT topic_id FROM questions WHERE id = OLD.question_id);
END;

CREATE TRIGGER IF NOT EXISTS question_content_review_pass AFTER UPDATE OF public_json, private_json, review_json, valid ON questions
WHEN OLD.public_json <> NEW.public_json
  OR OLD.private_json <> NEW.private_json
  OR OLD.review_json <> NEW.review_json
  OR OLD.valid <> NEW.valid
BEGIN
  UPDATE questions SET content_review_pass = OLD.content_review_pass + 1 WHERE id = NEW.id;
  UPDATE topics SET release_digest = NULL, published_by = NULL, published_at = NULL WHERE id = NEW.topic_id;
END;

CREATE TRIGGER IF NOT EXISTS signoff_insert_withdraw AFTER INSERT ON question_signoffs BEGIN
  UPDATE topics SET release_digest = NULL, published_by = NULL, published_at = NULL WHERE id = NEW.topic_id;
END;

CREATE TRIGGER IF NOT EXISTS signoff_update_withdraw AFTER UPDATE ON question_signoffs BEGIN
  UPDATE topics SET release_digest = NULL, published_by = NULL, published_at = NULL WHERE id = NEW.topic_id;
END;

CREATE TRIGGER IF NOT EXISTS signoff_delete_withdraw AFTER DELETE ON question_signoffs BEGIN
  UPDATE topics SET release_digest = NULL, published_by = NULL, published_at = NULL WHERE id = OLD.topic_id;
END;
