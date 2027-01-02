-- Add-only feedback schema for TASK-079. A signed-in member sends feedback and
-- an enabled admin answers it. The reply lives on the same row, so the sender
-- reads it without a join and the reply cannot appear without an audit line.
-- Do not run this migration by hand. The deploy script runs it after a backup.
CREATE TABLE IF NOT EXISTS feedback (
  feedback_id TEXT PRIMARY KEY,
  sender_user_id TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('bug', 'idea', 'other')),
  message TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('new', 'replied')),
  created_at TEXT NOT NULL,
  reply_body TEXT,
  reply_by_user_id TEXT,
  reply_at TEXT,
  CHECK (
    (status = 'new' AND reply_body IS NULL AND reply_by_user_id IS NULL AND reply_at IS NULL)
    OR
    (status = 'replied' AND reply_body IS NOT NULL AND reply_by_user_id IS NOT NULL AND reply_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS feedback_sender_idx
  ON feedback(sender_user_id, created_at);

CREATE INDEX IF NOT EXISTS feedback_inbox_idx
  ON feedback(status, created_at);
