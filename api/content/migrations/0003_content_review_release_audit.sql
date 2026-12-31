-- TASK-027: append-only review pass, event and release audit records.
-- This migration is add-only and is intentionally not executed by this task.

CREATE TABLE IF NOT EXISTS content_review_signoffs (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES items(id),
  review_pass INTEGER NOT NULL CHECK (review_pass >= 1),
  content_hash TEXT NOT NULL,
  reviewer_id TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approve','reject','needs_changes')),
  notes TEXT NOT NULL CHECK (length(trim(notes)) BETWEEN 1 AND 500),
  at TEXT NOT NULL,
  UNIQUE (item_id, review_pass)
);

CREATE INDEX IF NOT EXISTS content_review_signoffs_item_pass
  ON content_review_signoffs(item_id, review_pass DESC);

CREATE INDEX IF NOT EXISTS content_review_signoffs_reviewer_at
  ON content_review_signoffs(reviewer_id, at DESC);

CREATE TABLE IF NOT EXISTS content_review_events (
  id TEXT PRIMARY KEY,
  objective_id TEXT NOT NULL,
  item_id TEXT,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('submit','signoff','batch_signoff','withdraw')),
  at TEXT NOT NULL,
  details_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS content_review_events_objective_at
  ON content_review_events(objective_id, at DESC);

CREATE TABLE IF NOT EXISTS content_release_snapshots (
  release_id TEXT PRIMARY KEY REFERENCES releases(id),
  batch_id TEXT NOT NULL,
  item_content_hashes_json TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1))
);

CREATE INDEX IF NOT EXISTS content_release_snapshots_batch
  ON content_release_snapshots(batch_id);

CREATE TABLE IF NOT EXISTS content_release_audit (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('release','withdraw')),
  objective_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  at TEXT NOT NULL,
  item_count INTEGER NOT NULL CHECK (item_count >= 0),
  approved_count INTEGER NOT NULL CHECK (approved_count >= 0),
  note TEXT
);

CREATE INDEX IF NOT EXISTS content_release_audit_objective_at
  ON content_release_audit(objective_id, at DESC);

CREATE INDEX IF NOT EXISTS content_release_audit_batch
  ON content_release_audit(batch_id);
