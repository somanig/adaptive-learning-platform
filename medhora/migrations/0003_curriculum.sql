-- Remove the previous multi-table curriculum schema (if present).
DROP TABLE IF EXISTS learning_objectives;
DROP TABLE IF EXISTS topics;
DROP TABLE IF EXISTS sub_strands;
DROP TABLE IF EXISTS content_strands;
DROP TABLE IF EXISTS curriculum_levels;
DROP TABLE IF EXISTS mathematics_pathways;

-- Single curriculum table. Each row is one learning objective and carries
-- its place in the hierarchy as columns. No separate levels/pathways/strands/
-- sub-strands/topics/objectives tables.
CREATE TABLE IF NOT EXISTS curriculum (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL REFERENCES subjects(slug) ON UPDATE CASCADE,
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 6),
  pathway TEXT NOT NULL CHECK (pathway IN ('common', 'standard', 'foundation')),
  content_strand TEXT NOT NULL,
  sub_strand TEXT,
  topic TEXT NOT NULL,
  objective_code TEXT,
  objective_text TEXT NOT NULL,
  notes TEXT,
  prerequisite_id TEXT REFERENCES curriculum(id) ON DELETE SET NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_curriculum_subject_level_pathway
  ON curriculum(subject, level, pathway);
CREATE INDEX IF NOT EXISTS idx_curriculum_topic ON curriculum(topic);
CREATE INDEX IF NOT EXISTS idx_curriculum_content_strand ON curriculum(content_strand);
CREATE INDEX IF NOT EXISTS idx_curriculum_prerequisite ON curriculum(prerequisite_id);
