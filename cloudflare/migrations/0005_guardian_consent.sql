PRAGMA foreign_keys = ON;

-- One child can have consent history. Only one consent record per child can be
-- active at a time. Withdrawal keeps the historical record and timestamp.
CREATE TABLE consent_records (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  guardian_uid TEXT NOT NULL REFERENCES users(uid),
  consent_text_version TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','withdrawn')),
  granted_at TEXT NOT NULL,
  withdrawn_at TEXT,
  withdrawn_by TEXT
);
CREATE INDEX consent_records_child ON consent_records(child_id, granted_at);
CREATE UNIQUE INDEX consent_records_one_active ON consent_records(child_id) WHERE status = 'active';
