-- Subjects reference table. Mathematics is available now;
-- science and english are registered for later phases.
CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  is_available INTEGER NOT NULL DEFAULT 0 CHECK (is_available IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_subjects_slug ON subjects(slug);

-- Seed the three subjects. Only mathematics is available in this phase.
INSERT INTO subjects (id, slug, name, is_available, sort_order) VALUES
  ('subj-mathematics', 'mathematics', 'Mathematics', 1, 1),
  ('subj-science', 'science', 'Science', 0, 2),
  ('subj-english', 'english', 'English', 0, 3)
ON CONFLICT(slug) DO NOTHING;
