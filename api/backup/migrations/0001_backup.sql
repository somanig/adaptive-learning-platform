-- Backup and migration run records for the deploy guard.
-- Add-only. The live database may already have a schema_migrations table
-- from scripts/tursoMigrations.ts with a different shape (name, checksum,
-- applied_at). Treat that as an overlap to reconcile later; do not edit it.
CREATE TABLE IF NOT EXISTS restore_points (
  id TEXT PRIMARY KEY,
  database_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS restore_points_db_time
  ON restore_points(database_name, created_at);

CREATE TABLE IF NOT EXISTS schema_migrations (
  database_name TEXT NOT NULL,
  restore_point_id TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  migrations_applied TEXT NOT NULL
);
