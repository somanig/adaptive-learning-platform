-- TASK-091. A parent holds one referral code and passes it to another parent.
-- A referral moves pending -> qualified -> rewarded, one step per promotion
-- pass: it qualifies when the referred parent has a child actually linked, and
-- it is rewarded on the next pass with one extra pilot month. Nothing here
-- stores a child's name or work; the qualification reads the link, not the child.

CREATE TABLE IF NOT EXISTS referral_codes (
  uid TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS referrals (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  referrer_uid TEXT NOT NULL,
  referred_uid TEXT NOT NULL UNIQUE,
  state TEXT NOT NULL CHECK (state IN ('pending', 'qualified', 'rewarded')),
  reward_months INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  qualified_at TEXT,
  rewarded_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer
  ON referrals (referrer_uid, state);
