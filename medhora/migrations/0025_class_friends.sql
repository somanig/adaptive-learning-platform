-- TASK-092. Friends inside a class, and nothing wider than that. A request is
-- one student asking another, inside the same class, and a friendship only exists
-- when the second student agrees. There is no free-text channel: this is a
-- connection, not a conversation.
CREATE TABLE IF NOT EXISTS friend_requests (
  id TEXT PRIMARY KEY,
  from_uid TEXT NOT NULL,
  to_uid TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  responded_at TEXT,
  CHECK (from_uid <> to_uid)
);

CREATE UNIQUE INDEX IF NOT EXISTS friend_requests_one_pending
  ON friend_requests (from_uid, to_uid) WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS friend_requests_to ON friend_requests (to_uid, status);
CREATE INDEX IF NOT EXISTS friend_requests_from ON friend_requests (from_uid, status);
