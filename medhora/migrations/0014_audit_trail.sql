-- Admin-facing change history (TASK-081). Add-only.
-- A row holds the acting adult, the action, a reference to the changed object and
-- a short details object. It never holds a learner id, name, email, age or answer.
-- Content release and withdraw rows stay in release_audit, which the viewer reads
-- through a union, so one history is shown without copying rows twice.
CREATE TABLE IF NOT EXISTS audit_trail (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('role', 'link', 'release', 'report')),
  action TEXT NOT NULL,
  actor_uid TEXT NOT NULL,
  subject_id TEXT,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS audit_trail_created ON audit_trail(created_at);
CREATE INDEX IF NOT EXISTS audit_trail_kind_created ON audit_trail(kind, created_at);
