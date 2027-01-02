-- TASK-119. A class streak leaderboard needs two separate choices: the student
-- picks a nickname, and a linked guardian switches sharing on. Both tables are
-- the only source for the board, so a child who has not opted in cannot appear.
CREATE TABLE IF NOT EXISTS leaderboard_nicknames (
  uid TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS leaderboard_nicknames_lower ON leaderboard_nicknames (lower(nickname));

CREATE TABLE IF NOT EXISTS leaderboard_opt_ins (
  uid TEXT PRIMARY KEY,
  guardian_user_id TEXT NOT NULL,
  granted_at TEXT NOT NULL DEFAULT (datetime('now')),
  revoked_at TEXT
);
