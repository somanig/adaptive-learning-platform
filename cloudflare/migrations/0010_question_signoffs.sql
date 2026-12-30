PRAGMA foreign_keys = ON;

-- Per-question human sign-off for one content review pass.
-- A question content edit increments content_review_pass, so the old sign-off
-- stays as history but is no longer current. The content hash binds the
-- decision to the exact question content the reviewer saw.
ALTER TABLE questions ADD COLUMN content_review_pass INTEGER NOT NULL DEFAULT 1;

CREATE TABLE question_signoffs (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL REFERENCES topics(id),
  question_id TEXT NOT NULL REFERENCES questions(id),
  review_pass INTEGER NOT NULL CHECK (review_pass >= 1),
  content_hash TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approved','rejected')),
  comment TEXT NOT NULL,
  reviewer_uid TEXT NOT NULL REFERENCES users(uid),
  created_at TEXT NOT NULL,
  UNIQUE (question_id, review_pass)
);

CREATE INDEX question_signoffs_topic ON question_signoffs(topic_id, review_pass, decision);
CREATE INDEX question_signoffs_question_pass ON question_signoffs(question_id, review_pass);

-- Editing the text, answer or review content of a question starts a new review
-- pass and withdraws its released topic.
CREATE TRIGGER question_content_review_pass AFTER UPDATE OF public_json, private_json, review_json, valid ON questions
WHEN OLD.public_json <> NEW.public_json
  OR OLD.private_json <> NEW.private_json
  OR OLD.review_json <> NEW.review_json
  OR OLD.valid <> NEW.valid
BEGIN
  UPDATE questions SET content_review_pass = OLD.content_review_pass + 1 WHERE id = NEW.id;
  UPDATE topics SET release_digest = NULL, published_by = NULL, published_at = NULL WHERE id = NEW.topic_id;
END;

-- Any sign-off change withdraws a released topic until it is reviewed again.
CREATE TRIGGER signoff_insert_withdraw AFTER INSERT ON question_signoffs BEGIN
  UPDATE topics SET release_digest = NULL, published_by = NULL, published_at = NULL WHERE id = NEW.topic_id;
END;
CREATE TRIGGER signoff_update_withdraw AFTER UPDATE ON question_signoffs BEGIN
  UPDATE topics SET release_digest = NULL, published_by = NULL, published_at = NULL WHERE id = NEW.topic_id;
END;
CREATE TRIGGER signoff_delete_withdraw AFTER DELETE ON question_signoffs BEGIN
  UPDATE topics SET release_digest = NULL, published_by = NULL, published_at = NULL WHERE id = OLD.topic_id;
END;
