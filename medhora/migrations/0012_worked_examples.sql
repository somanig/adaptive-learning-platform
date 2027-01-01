-- One worked example per topic, shown to the student before practice starts
-- (TASK-054). Add-only: no existing table or column changes here.
-- The example is stored, not generated per request, so a student always sees
-- the same worked steps for a topic.
CREATE TABLE IF NOT EXISTS worked_examples (
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 6),
  pathway TEXT NOT NULL CHECK (pathway IN ('common', 'standard', 'foundation')),
  subject TEXT NOT NULL,
  topic TEXT NOT NULL,
  problem TEXT NOT NULL,
  steps_json TEXT NOT NULL,
  final_answer TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (level, pathway, topic)
);

CREATE INDEX IF NOT EXISTS idx_worked_examples_topic
  ON worked_examples (topic);
