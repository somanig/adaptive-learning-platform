-- Add-only curriculum schema from docs/ARCHITECTURE.md section 5.1.
-- Owns subjects, levels, strands, objectives and legacy_topic_map.
-- Table and column names are generic: no subject or level range is assumed.
-- Do not run this migration by hand.
--
-- Overlap note: medhora/migrations/0002_subjects.sql and 0003_curriculum.sql
-- define an older subjects and curriculum layout in the same shared Turso
-- database. This migration follows section 5.1 instead. Merging the old rows
-- is later data work (TASK-026), not part of this file.

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS levels (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  code TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  UNIQUE (subject_id, code)
);

CREATE TABLE IF NOT EXISTS strands (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  name TEXT NOT NULL,
  UNIQUE (subject_id, name)
);

CREATE TABLE IF NOT EXISTS objectives (
  id TEXT PRIMARY KEY,
  level_id TEXT NOT NULL REFERENCES levels(id),
  strand_id TEXT NOT NULL REFERENCES strands(id),
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  syllabus_ref TEXT
);

CREATE INDEX IF NOT EXISTS idx_objectives_level ON objectives(level_id);
CREATE INDEX IF NOT EXISTS idx_objectives_strand ON objectives(strand_id);

CREATE TABLE IF NOT EXISTS legacy_topic_map (
  pilot_topic_id TEXT PRIMARY KEY,
  objective_id TEXT NOT NULL REFERENCES objectives(id)
);

CREATE INDEX IF NOT EXISTS idx_legacy_topic_map_objective ON legacy_topic_map(objective_id);
