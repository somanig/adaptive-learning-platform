-- TASK-076. A student asks a doubt and gets a safe hint; the doubt then shows in
-- the reviewer list. The message stored here is already redacted by the tutor
-- pre-screen, and no answer, name, email or phone number is kept.
CREATE TABLE IF NOT EXISTS student_doubts (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  message TEXT NOT NULL,
  hint TEXT NOT NULL,
  hint_source TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  distress INTEGER NOT NULL DEFAULT 0,
  pii_redacted INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_student_doubts_created ON student_doubts (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_doubts_uid ON student_doubts (uid, created_at DESC);
