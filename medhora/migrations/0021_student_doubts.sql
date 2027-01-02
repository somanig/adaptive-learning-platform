-- TASK-076. The student doubt box.
--
-- A child asks about one practice question. The doubt is stored with the safe hint
-- they were given, so a reviewer can see both what was asked and what MEDHORA said.
-- The message is stored after the tutor's screens have removed email addresses, phone
-- numbers and identity numbers, so no personal data lands in this table.
--
-- Nothing here identifies a child to a reviewer: the list shows a stable pseudonymous
-- reference per child, not the account id, name or email.
CREATE TABLE IF NOT EXISTS student_doubts (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  request_id TEXT NOT NULL,
  attempt_id TEXT,
  topic TEXT NOT NULL,
  question_text TEXT NOT NULL,
  learner_message TEXT NOT NULL,
  hint_text TEXT NOT NULL,
  hint_source TEXT NOT NULL CHECK (hint_source IN ('tutor', 'fallback', 'safety')),
  safety_flag INTEGER NOT NULL DEFAULT 0 CHECK (safety_flag IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered', 'closed')),
  reply_text TEXT,
  reviewed_by_ref TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (uid, request_id)
);

-- A child's own list, newest first.
CREATE INDEX IF NOT EXISTS idx_student_doubts_uid
  ON student_doubts (uid, created_at DESC);

-- The reviewer queue: safety doubts first, then the longest wait.
CREATE INDEX IF NOT EXISTS idx_student_doubts_queue
  ON student_doubts (status, safety_flag DESC, created_at);
