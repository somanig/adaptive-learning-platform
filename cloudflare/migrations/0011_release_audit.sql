PRAGMA foreign_keys = ON;

-- Audit record for single and batch topic release or withdrawal.
CREATE TABLE release_audit (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('release','withdraw')),
  topic_id TEXT NOT NULL REFERENCES topics(id),
  digest TEXT,
  actor_uid TEXT NOT NULL REFERENCES users(uid),
  acted_at TEXT NOT NULL,
  note TEXT,
  details_json TEXT NOT NULL
);
CREATE INDEX release_audit_topic ON release_audit(topic_id, acted_at);
CREATE INDEX release_audit_batch ON release_audit(batch_id);
