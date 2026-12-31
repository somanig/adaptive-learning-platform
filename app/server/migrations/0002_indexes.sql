-- Indexes for the question bank and audit queries at large row counts.
-- Add-only: no table or column is removed here.
CREATE INDEX IF NOT EXISTS questions_status_created ON questions (status, created_at DESC);
CREATE INDEX IF NOT EXISTS questions_created_id ON questions (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS questions_source_status ON questions (source, status, created_at DESC);
CREATE INDEX IF NOT EXISTS questions_level_objective ON questions (level, objective_id, status);
CREATE INDEX IF NOT EXISTS attempts_objective ON attempts (objective_id, student_id);
CREATE INDEX IF NOT EXISTS audit_log_at ON audit_log (at DESC, id DESC);
CREATE INDEX IF NOT EXISTS audit_log_actor ON audit_log (actor, at DESC);
CREATE INDEX IF NOT EXISTS question_reports_status ON question_reports (status, at DESC);
CREATE INDEX IF NOT EXISTS users_role ON users (role, created_at DESC);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions (expires_at);
