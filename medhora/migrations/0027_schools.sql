-- TASK-102. Schools and clusters sit above classes so an admin can group them.
-- Grouping is organisation only: no learner data moves, and a class keeps its
-- own roster. A class sits in one school at a time, and in at most one cluster.

CREATE TABLE IF NOT EXISTS schools (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 80),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  closed_at TEXT
);

CREATE TABLE IF NOT EXISTS clusters (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 80),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  closed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_clusters_school
  ON clusters (school_id, closed_at);

CREATE TABLE IF NOT EXISTS class_placements (
  class_id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  cluster_id TEXT,
  placed_by TEXT NOT NULL,
  placed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_class_placements_school
  ON class_placements (school_id, cluster_id);
