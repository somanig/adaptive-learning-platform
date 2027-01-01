-- Persist the learner-selected practice approach with each attempt.
-- Nullable for backward compatibility with attempts recorded before this migration.
ALTER TABLE attempts
  ADD COLUMN practice_method TEXT
  CHECK (
    practice_method IS NULL OR practice_method IN (
      'visual',
      'guided',
      'independent',
      'error-detective',
      'puzzle',
      'real-world',
      'two-ways',
      'mastery'
    )
  );
