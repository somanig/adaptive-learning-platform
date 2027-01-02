-- TASK-084. Weekly usage watch for administrators.
--
-- usage_limits holds the weekly budget per counted activity. A NULL weekly_limit
-- means "watch only": the report shows the number and the trend, and no percent.
-- The numbers are MEDHORA's own pilot budgets, not provider quotas; provider
-- quotas (Cloudflare, Turso, Firebase) are listed separately in the report
-- because only their dashboards know the real usage.
CREATE TABLE IF NOT EXISTS usage_limits (
  counter TEXT PRIMARY KEY,
  weekly_limit INTEGER,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO usage_limits (counter, weekly_limit) VALUES
  ('practice_answers', 7000),
  ('generated_questions', 5000),
  ('tutor_hints', 2000),
  ('story_reads', 5000),
  ('chill_completions', 3000),
  ('pet_care_actions', 5000),
  ('points_awards', 5000),
  ('doubts', 500);
