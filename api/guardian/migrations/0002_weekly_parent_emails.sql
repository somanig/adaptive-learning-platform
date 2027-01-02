-- TASK-078. One row per parent, per child, per week, so a weekly email is sent
-- once even if the trigger runs twice. The parent is held as a SHA-256 reference,
-- not an address: a send log must not become a second copy of parent contact
-- details, and deleting the account leaves nothing readable behind.

CREATE TABLE IF NOT EXISTS weekly_parent_emails (
  learner_id TEXT NOT NULL,
  parent_ref TEXT NOT NULL,
  week_of TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (learner_id, parent_ref, week_of)
);

CREATE INDEX IF NOT EXISTS idx_weekly_parent_emails_learner
  ON weekly_parent_emails (learner_id);
