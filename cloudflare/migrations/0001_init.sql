PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  uid TEXT PRIMARY KEY, role TEXT NOT NULL CHECK (role IN ('student','reviewer','admin')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1))
);
CREATE TABLE IF NOT EXISTS topics (
  id TEXT PRIMARY KEY, objective_id TEXT NOT NULL UNIQUE, digest TEXT NOT NULL,
  objective_json TEXT NOT NULL, question_count INTEGER NOT NULL,
  release_digest TEXT, published_by TEXT, published_at TEXT
);
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY, topic_id TEXT NOT NULL REFERENCES topics(id), digest TEXT NOT NULL,
  ordinal INTEGER NOT NULL, purpose TEXT NOT NULL, difficulty INTEGER NOT NULL,
  public_json TEXT NOT NULL, private_json TEXT NOT NULL, review_json TEXT NOT NULL,
  valid INTEGER NOT NULL CHECK (valid IN (0,1)), example INTEGER NOT NULL CHECK (example IN (0,1))
);
CREATE INDEX IF NOT EXISTS questions_topic_purpose ON questions(topic_id, purpose, ordinal);
CREATE INDEX IF NOT EXISTS questions_topic_ordinal ON questions(topic_id, ordinal, digest);
CREATE TABLE IF NOT EXISTS reviews (
  question_id TEXT NOT NULL REFERENCES questions(id), dimension TEXT NOT NULL
    CHECK (dimension IN ('curriculum','mathematics','hintSafety')),
  digest TEXT NOT NULL, uid TEXT NOT NULL, decision TEXT NOT NULL CHECK (decision IN ('approve','changes_requested')),
  note TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY(question_id, dimension)
);
CREATE TABLE IF NOT EXISTS review_events (
  id TEXT PRIMARY KEY, topic_id TEXT NOT NULL, question_id TEXT, uid TEXT NOT NULL,
  action TEXT NOT NULL, details TEXT NOT NULL, at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS review_events_topic ON review_events(topic_id, at);
CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY, uid TEXT NOT NULL, question_id TEXT NOT NULL REFERENCES questions(id),
  topic_id TEXT NOT NULL, outcome TEXT NOT NULL, score REAL NOT NULL, request_hash TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS attempts_user ON attempts(uid, created_at);
CREATE TABLE IF NOT EXISTS progress (
  uid TEXT NOT NULL, topic_id TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL, PRIMARY KEY(uid, topic_id)
);
CREATE TRIGGER IF NOT EXISTS attempt_updates_progress AFTER INSERT ON attempts BEGIN
  INSERT INTO progress(uid,topic_id,attempts,correct,updated_at)
  VALUES (NEW.uid,NEW.topic_id,1,CASE WHEN NEW.outcome='correct' THEN 1 ELSE 0 END,NEW.created_at)
  ON CONFLICT(uid,topic_id) DO UPDATE SET attempts=attempts+1,
    correct=correct+CASE WHEN NEW.outcome='correct' THEN 1 ELSE 0 END, updated_at=excluded.updated_at;
END;
CREATE TRIGGER IF NOT EXISTS review_insert_audit AFTER INSERT ON reviews BEGIN
  INSERT INTO review_events VALUES(lower(hex(randomblob(16))),
    (SELECT topic_id FROM questions WHERE id=NEW.question_id),NEW.question_id,NEW.uid,'review',
    json_object('dimension',NEW.dimension,'decision',NEW.decision,'note',NEW.note,'digest',NEW.digest),NEW.updated_at);
END;
CREATE TRIGGER IF NOT EXISTS review_update_audit AFTER UPDATE ON reviews BEGIN
  INSERT INTO review_events VALUES(lower(hex(randomblob(16))),
    (SELECT topic_id FROM questions WHERE id=NEW.question_id),NEW.question_id,NEW.uid,'review',
    json_object('dimension',NEW.dimension,'decision',NEW.decision,'note',NEW.note,'digest',NEW.digest),NEW.updated_at);
END;
CREATE TRIGGER IF NOT EXISTS release_audit AFTER UPDATE OF release_digest ON topics
WHEN NEW.release_digest IS NOT NULL AND NEW.release_digest != COALESCE(OLD.release_digest,'') BEGIN
  INSERT INTO review_events VALUES(lower(hex(randomblob(16))),NEW.id,NULL,NEW.published_by,'publish',
    json_object('digest',NEW.release_digest),NEW.published_at);
END;
-- Changing a review immediately withdraws the topic, including when a review is removed.
CREATE TRIGGER IF NOT EXISTS review_insert_withdraw AFTER INSERT ON reviews BEGIN
  UPDATE topics SET release_digest=NULL, published_by=NULL, published_at=NULL
  WHERE id=(SELECT topic_id FROM questions WHERE id=NEW.question_id);
END;
CREATE TRIGGER IF NOT EXISTS review_update_withdraw AFTER UPDATE ON reviews BEGIN
  UPDATE topics SET release_digest=NULL, published_by=NULL, published_at=NULL
  WHERE id=(SELECT topic_id FROM questions WHERE id=NEW.question_id);
END;
CREATE TRIGGER IF NOT EXISTS review_delete_withdraw AFTER DELETE ON reviews BEGIN
  UPDATE topics SET release_digest=NULL, published_by=NULL, published_at=NULL
  WHERE id=(SELECT topic_id FROM questions WHERE id=OLD.question_id);
END;
