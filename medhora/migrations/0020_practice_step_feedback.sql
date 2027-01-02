-- Add-only record of the tries on one practice question (TASK-056).
-- The first answer still decides the recorded outcome in practice_attempts, so a
-- retry never changes mastery or points. These rows only remember what the child
-- typed on each try, so a duplicate submit is ignored and the step feedback can
-- be repeated for the same try. Nothing here is dropped or changed.
CREATE TABLE IF NOT EXISTS practice_answer_tries (
  attempt_id TEXT NOT NULL,
  try_number INTEGER NOT NULL CHECK (try_number >= 1),
  uid TEXT NOT NULL,
  answer_text TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('correct', 'incorrect')),
  step_index INTEGER CHECK (step_index IS NULL OR step_index >= 1),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (attempt_id, try_number)
);

CREATE INDEX IF NOT EXISTS idx_practice_answer_tries_uid
  ON practice_answer_tries (uid, created_at);

-- Hint calls counted per pseudonymous caller key, so a learner cannot loop the
-- tutor. The key is a hash; no learner id, name or answer is stored here.
CREATE TABLE IF NOT EXISTS tutor_hint_calls (
  caller_key TEXT NOT NULL,
  called_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_tutor_hint_calls_key
  ON tutor_hint_calls (caller_key, called_at);
