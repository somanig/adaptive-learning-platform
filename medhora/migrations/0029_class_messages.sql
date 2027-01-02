-- TASK-098. One thread per student per class, text only. The thread belongs to
-- the class link, so a student who left the class cannot post and a teacher who
-- does not own the class cannot read it. A parent reads through the guardian
-- link and never writes.

CREATE TABLE IF NOT EXISTS message_threads (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL,
  student_uid TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_message_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (class_id, student_uid)
);

CREATE INDEX IF NOT EXISTS idx_message_threads_student
  ON message_threads (student_uid);

CREATE INDEX IF NOT EXISTS idx_message_threads_class
  ON message_threads (class_id);

CREATE TABLE IF NOT EXISTS class_messages (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL,
  sender_uid TEXT NOT NULL,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('student', 'teacher')),
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 1000),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_class_messages_thread
  ON class_messages (thread_id, created_at);
