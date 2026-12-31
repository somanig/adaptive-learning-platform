-- Add-only content module schema. Apply only through the controlled deployment path.
CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  objective_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('bank', 'generated')),
  difficulty INTEGER NOT NULL CHECK (difficulty BETWEEN 1 AND 10),
  stem TEXT NOT NULL,
  format TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'in_review', 'approved', 'released', 'retired')),
  version INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS items_objective_status_idx ON items(objective_id, status);
CREATE INDEX IF NOT EXISTS items_source_idx ON items(source);

CREATE TABLE IF NOT EXISTS item_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id TEXT NOT NULL REFERENCES items(id),
  reviewer_id TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approve', 'reject', 'needs_changes')),
  notes TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS item_reviews_item_at_idx ON item_reviews(item_id, at);

CREATE TABLE IF NOT EXISTS releases (
  id TEXT PRIMARY KEY,
  objective_id TEXT,
  item_ids_json TEXT NOT NULL,
  released_by TEXT NOT NULL,
  at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS releases_objective_at_idx ON releases(objective_id, at);

CREATE TABLE IF NOT EXISTS generated_items (
  id TEXT PRIMARY KEY,
  objective_id TEXT NOT NULL,
  generator_version TEXT NOT NULL,
  seed_params_json TEXT NOT NULL,
  flagged INTEGER NOT NULL DEFAULT 0 CHECK (flagged IN (0, 1)),
  served_count INTEGER NOT NULL DEFAULT 0 CHECK (served_count >= 0)
);

CREATE INDEX IF NOT EXISTS generated_items_objective_idx ON generated_items(objective_id);

-- Full question-bank repository records. Add-only: these tables persist the
-- prototype public/confidential/validation/version/worked-example/migration
-- records behind ContentStore. No data is seeded by this migration.
CREATE TABLE IF NOT EXISTS question_bank_public (
  question_id TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS question_bank_confidential (
  question_id TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS question_bank_versions (
  version_doc_id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL,
  payload_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS question_bank_versions_question_idx ON question_bank_versions(question_id);

CREATE TABLE IF NOT EXISTS question_bank_validation (
  question_id TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS question_bank_worked_examples (
  worked_example_id TEXT PRIMARY KEY,
  objective_id TEXT NOT NULL,
  payload_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS question_bank_worked_examples_objective_idx ON question_bank_worked_examples(objective_id);

CREATE TABLE IF NOT EXISTS question_bank_migrations (
  run_id TEXT PRIMARY KEY,
  executed_at TEXT NOT NULL,
  payload_json TEXT NOT NULL
);
