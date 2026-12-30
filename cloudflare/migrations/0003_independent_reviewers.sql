PRAGMA foreign_keys = ON;

-- A reviewer decision is unique per question, review area and reviewer.
-- Preserve the existing decision for each question/area while allowing a
-- second independent reviewer to record a separate decision.
DROP TRIGGER IF EXISTS review_insert_audit;
DROP TRIGGER IF EXISTS review_update_audit;
DROP TRIGGER IF EXISTS review_insert_withdraw;
DROP TRIGGER IF EXISTS review_update_withdraw;
DROP TRIGGER IF EXISTS review_delete_withdraw;

CREATE TABLE reviews_v2 (
  question_id TEXT NOT NULL REFERENCES questions(id),
  dimension TEXT NOT NULL CHECK (dimension IN ('curriculum','mathematics','hintSafety')),
  digest TEXT NOT NULL,
  uid TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approve','changes_requested')),
  note TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(question_id, dimension, uid)
);

INSERT INTO reviews_v2(question_id,dimension,digest,uid,decision,note,updated_at)
SELECT question_id,dimension,digest,uid,decision,note,updated_at FROM reviews;

DROP TABLE reviews;
ALTER TABLE reviews_v2 RENAME TO reviews;

CREATE INDEX reviews_question_digest ON reviews(question_id,digest,dimension,decision,uid);
CREATE INDEX reviews_topic_digest ON reviews(digest,dimension,decision,uid);

CREATE TRIGGER review_insert_audit AFTER INSERT ON reviews BEGIN
  INSERT INTO review_events VALUES(lower(hex(randomblob(16))),
    (SELECT topic_id FROM questions WHERE id=NEW.question_id),NEW.question_id,NEW.uid,'review',
    json_object('dimension',NEW.dimension,'decision',NEW.decision,'note',NEW.note,'digest',NEW.digest),NEW.updated_at);
END;
CREATE TRIGGER review_update_audit AFTER UPDATE ON reviews BEGIN
  INSERT INTO review_events VALUES(lower(hex(randomblob(16))),
    (SELECT topic_id FROM questions WHERE id=NEW.question_id),NEW.question_id,NEW.uid,'review',
    json_object('dimension',NEW.dimension,'decision',NEW.decision,'note',NEW.note,'digest',NEW.digest),NEW.updated_at);
END;
CREATE TRIGGER review_insert_withdraw AFTER INSERT ON reviews BEGIN
  UPDATE topics SET release_digest=NULL,published_by=NULL,published_at=NULL
  WHERE id=(SELECT topic_id FROM questions WHERE id=NEW.question_id);
END;
CREATE TRIGGER review_update_withdraw AFTER UPDATE ON reviews BEGIN
  UPDATE topics SET release_digest=NULL,published_by=NULL,published_at=NULL
  WHERE id=(SELECT topic_id FROM questions WHERE id=NEW.question_id);
END;
CREATE TRIGGER review_delete_withdraw AFTER DELETE ON reviews BEGIN
  UPDATE topics SET release_digest=NULL,published_by=NULL,published_at=NULL
  WHERE id=(SELECT topic_id FROM questions WHERE id=OLD.question_id);
END;
