-- Add-only student pathway schema for TASK-090. A pathway is a proposed route
-- through steps; a step is finished only when its evidence rule is met.
-- Do not run this migration by hand. The deploy script runs it after a backup.
CREATE TABLE IF NOT EXISTS learning_pathways (
  pathway_id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  rule_version TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS learning_pathways_learner_idx
  ON learning_pathways(learner_id, created_at);

CREATE TABLE IF NOT EXISTS learning_pathway_steps (
  pathway_id TEXT NOT NULL,
  step_id TEXT NOT NULL,
  position INTEGER NOT NULL CHECK (position >= 0),
  objective_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('practise', 'confirm', 'revisit')),
  required INTEGER NOT NULL CHECK (required IN (0, 1)),
  rule_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('locked', 'open', 'finished', 'skipped')),
  finished_at TEXT,
  evidence TEXT,
  PRIMARY KEY (pathway_id, step_id),
  UNIQUE (pathway_id, position)
);

CREATE INDEX IF NOT EXISTS learning_pathway_steps_status_idx
  ON learning_pathway_steps(pathway_id, status);
