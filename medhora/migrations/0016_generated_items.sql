-- Add-only log of served generated questions for reviewer sampling and reports
-- (TASK-034). The columns match the unified content schema so the pilot and
-- the new Worker can read the same rows. This migration changes no existing
-- table and stores no child data.
CREATE TABLE IF NOT EXISTS generated_items (
  id TEXT PRIMARY KEY,
  objective_id TEXT NOT NULL,
  generator_version TEXT NOT NULL,
  seed_params_json TEXT NOT NULL,
  flagged INTEGER NOT NULL DEFAULT 0 CHECK (flagged IN (0, 1)),
  served_count INTEGER NOT NULL DEFAULT 0 CHECK (served_count >= 0)
);

CREATE INDEX IF NOT EXISTS generated_items_objective_idx ON generated_items(objective_id);
