-- Voluntary support for MEDHORA. Add-only: no existing table is changed.
-- Money is recorded in whole cents of one currency. No card, bank account or
-- other payment credential is stored here; a donation is only marked paid by an
-- administrator after the transfer is seen in the MEDHORA account.

CREATE TABLE IF NOT EXISTS donation_causes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 80),
  summary TEXT NOT NULL CHECK (length(trim(summary)) BETWEEN 1 AND 200),
  purpose TEXT NOT NULL CHECK (length(trim(purpose)) BETWEEN 1 AND 600),
  min_amount_cents INTEGER NOT NULL CHECK (min_amount_cents BETWEEN 100 AND 100000),
  max_amount_cents INTEGER NOT NULL CHECK (max_amount_cents BETWEEN 100 AND 100000),
  suggested_amount_cents TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'SGD' CHECK (currency = 'SGD'),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (max_amount_cents >= min_amount_cents)
);

CREATE TABLE IF NOT EXISTS donations (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  cause_id TEXT NOT NULL REFERENCES donation_causes(id),
  donor_uid TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  currency TEXT NOT NULL DEFAULT 'SGD' CHECK (currency = 'SGD'),
  status TEXT NOT NULL CHECK (
    status IN ('awaiting_transfer', 'submitted', 'verified', 'failed', 'cancelled', 'refunded')
  ),
  idempotency_key TEXT NOT NULL,
  transfer_reference TEXT,
  submitted_at TEXT,
  verified_at TEXT,
  verified_by TEXT,
  closed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- One donation per donor per browser submission. A double tap or a retried
-- request returns the first row instead of creating a second one.
CREATE UNIQUE INDEX IF NOT EXISTS idx_donations_donor_idempotency
  ON donations(donor_uid, idempotency_key);

CREATE INDEX IF NOT EXISTS idx_donations_donor
  ON donations(donor_uid, created_at);

CREATE INDEX IF NOT EXISTS idx_donations_status
  ON donations(status, created_at);

CREATE INDEX IF NOT EXISTS idx_donations_cause
  ON donations(cause_id, status);

-- Who changed a donation and when. Written in the same batch as the change.
CREATE TABLE IF NOT EXISTS donation_events (
  id TEXT PRIMARY KEY,
  donation_id TEXT NOT NULL REFERENCES donations(id),
  action TEXT NOT NULL CHECK (
    action IN ('created', 'submitted', 'verified', 'rejected', 'cancelled', 'refunded')
  ),
  from_status TEXT,
  to_status TEXT NOT NULL,
  actor_uid TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_donation_events_donation
  ON donation_events(donation_id, created_at);

-- Default funding purposes. They describe what MEDHORA spends money on, not a
-- named person or child. An administrator may edit or retire them.
INSERT OR IGNORE INTO donation_causes
  (id, title, summary, purpose, min_amount_cents, max_amount_cents, suggested_amount_cents, sort_order)
VALUES
  (
    'keep-medhora-free',
    'Keep Medhora free',
    'Hosting, sign-in and the practice engine that every learner uses.',
    'Medhora is free for every child. Support here pays for the database, the servers and the sign-in service, so no learner is ever asked to pay to practise.',
    100, 50000, '[500,1000,2500]', 10
  ),
  (
    'more-practice-questions',
    'More practice questions',
    'New checked questions for more topics and levels.',
    'Each new question is written, reviewed and signed off before a child sees it. Support here pays for the review time that grows the question bank beyond the current Singapore Primary Mathematics topics.',
    100, 50000, '[500,1000,2500]', 20
  ),
  (
    'videos-and-accessibility',
    'Videos and accessibility',
    'Captioned video lessons and tools that help every learner.',
    'Support here pays for captioned teaching videos and for accessibility work such as larger text, keyboard use and read-aloud, so more children can learn in the way that suits them.',
    100, 50000, '[500,1000,2500]', 30
  );
