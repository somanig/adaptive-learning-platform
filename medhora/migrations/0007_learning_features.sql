-- Wider learning features for the MEDHORA pilot: video lessons, worked
-- examples, stories, calm sessions, pets, friends, study rooms, updates,
-- donations and tutor exchanges. Nothing here drops or rewrites pilot tables.

CREATE TABLE IF NOT EXISTS lesson_videos (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL DEFAULT 'mathematics',
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 6),
  objective_code TEXT,
  title TEXT NOT NULL,
  provider TEXT NOT NULL,
  url TEXT NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 5 CHECK (minutes BETWEEN 1 AND 60),
  blurb TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_lesson_videos_level
  ON lesson_videos(subject, level, sort_order);

CREATE TABLE IF NOT EXISTS worked_examples (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL DEFAULT 'mathematics',
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 6),
  objective_code TEXT,
  title TEXT NOT NULL,
  prompt TEXT NOT NULL,
  steps_json TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_worked_examples_level
  ON worked_examples(subject, level, sort_order);

CREATE TABLE IF NOT EXISTS stories (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  body TEXT NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 3 CHECK (minutes BETWEEN 1 AND 30),
  level_min INTEGER NOT NULL DEFAULT 1 CHECK (level_min BETWEEN 1 AND 6),
  level_max INTEGER NOT NULL DEFAULT 6 CHECK (level_max BETWEEN 1 AND 6),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS story_reads (
  uid TEXT NOT NULL,
  story_id TEXT NOT NULL,
  read_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (uid, story_id)
);

CREATE TABLE IF NOT EXISTS calm_sessions (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  seconds INTEGER NOT NULL CHECK (seconds BETWEEN 10 AND 1800),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_calm_sessions_uid
  ON calm_sessions(uid, created_at);

CREATE TABLE IF NOT EXISTS coin_ledger (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount <> 0),
  reason TEXT NOT NULL CHECK (reason IN ('calm', 'practice', 'pet')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_coin_ledger_uid ON coin_ledger(uid);

CREATE TABLE IF NOT EXISTS pets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  emoji TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price > 0),
  blurb TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS owned_pets (
  uid TEXT NOT NULL,
  pet_id TEXT NOT NULL,
  bought_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (uid, pet_id)
);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  audience TEXT NOT NULL CHECK (audience IN ('all', 'student', 'parent', 'teacher')),
  kind TEXT NOT NULL CHECK (kind IN ('update', 'upcoming')),
  starts_at TEXT NOT NULL DEFAULT (datetime('now')),
  ends_at TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_announcements_audience
  ON announcements(audience, kind, starts_at);

CREATE TABLE IF NOT EXISTS donations (
  id TEXT PRIMARY KEY,
  uid TEXT,
  amount_cents INTEGER NOT NULL CHECK (amount_cents BETWEEN 100 AND 1000000),
  currency TEXT NOT NULL DEFAULT 'SGD',
  note TEXT,
  status TEXT NOT NULL CHECK (status IN ('pledged', 'verified')),
  reference TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  verified_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_donations_uid ON donations(uid, created_at);

CREATE TABLE IF NOT EXISTS tutor_exchanges (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_tutor_exchanges_uid
  ON tutor_exchanges(uid, created_at);

CREATE TABLE IF NOT EXISTS friendships (
  id TEXT PRIMARY KEY,
  requester_uid TEXT NOT NULL,
  addressee_uid TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  responded_at TEXT,
  CHECK (requester_uid <> addressee_uid)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_friendships_pair
  ON friendships(requester_uid, addressee_uid);

CREATE INDEX IF NOT EXISTS idx_friendships_addressee
  ON friendships(addressee_uid, status);

CREATE TABLE IF NOT EXISTS friend_codes (
  uid TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS study_rooms (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  owner_uid TEXT NOT NULL,
  topic TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS study_room_members (
  room_id TEXT NOT NULL,
  uid TEXT NOT NULL,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (room_id, uid)
);

CREATE TABLE IF NOT EXISTS study_room_messages (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  uid TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_study_room_messages_room
  ON study_room_messages(room_id, created_at);

INSERT INTO lesson_videos (id, subject, level, objective_code, title, provider, url, minutes, blurb, sort_order) VALUES
  ('vid-p1-place-value', 'mathematics', 1, 'P1-NN-01', 'Place value: ones and tens', 'Khan Academy', 'https://www.khanacademy.org/math/cc-1st-grade-math/cc-1st-place-value', 6, 'Watch how a digit changes meaning when it moves one place left.', 1),
  ('vid-p2-addition', 'mathematics', 2, 'P2-AD-01', 'Adding within 100 with regrouping', 'Khan Academy', 'https://www.khanacademy.org/math/cc-2nd-grade-math/cc-2nd-add-subtract', 7, 'Watch a worked regrouping, then practise the same idea.', 2),
  ('vid-p3-times-tables', 'mathematics', 3, 'P3-MU-01', 'Times tables 6 to 9', 'YouTube', 'https://www.youtube.com/results?search_query=times+tables+6+to+9+song', 5, 'A short song and drill for the trickier tables.', 3),
  ('vid-p4-fractions', 'mathematics', 4, 'P4-FR-01', 'Fractions of a whole', 'Khan Academy', 'https://www.khanacademy.org/math/cc-4th-grade-math/cc-4th-fractions-topic', 8, 'See how a fraction names equal parts of one whole.', 4),
  ('vid-p5-decimals', 'mathematics', 5, 'P5-DC-01', 'Decimals: place value and tenths', 'Khan Academy', 'https://www.khanacademy.org/math/cc-5th-grade-math/cc-5th-decimals', 9, 'Read decimal place value before you add and multiply.', 5),
  ('vid-p5-percentage', 'mathematics', 5, 'P5-PC-01', 'Percentages as parts of 100', 'YouTube', 'https://www.youtube.com/results?search_query=percentage+as+parts+of+100+primary+5', 6, 'Turn a percentage into a fraction you already know.', 6),
  ('vid-p6-fraction-ops', 'mathematics', 6, 'P6-FR-01', 'Adding and subtracting unlike fractions', 'Khan Academy', 'https://www.khanacademy.org/math/arithmetic/fraction-arithmetic', 8, 'Watch the common-denominator steps in order, then try three questions.', 7),
  ('vid-p6-ratio', 'mathematics', 6, 'P6-RT-01', 'Ratio and proportion word problems', 'YouTube', 'https://www.youtube.com/results?search_query=ratio+word+problems+primary+6', 7, 'Model a ratio problem with a bar before you calculate.', 8)
ON CONFLICT(id) DO NOTHING;

INSERT INTO worked_examples (id, subject, level, objective_code, title, prompt, steps_json, sort_order) VALUES
  ('wk-p3-times', 'mathematics', 3, 'P3-MU-01', 'Times tables by splitting', 'What is 7 × 8?', '["Split 7 into 5 and 2.","5 × 8 = 40.","2 × 8 = 16.","Add the parts: 40 + 16 = 56."]', 1),
  ('wk-p4-frac', 'mathematics', 4, 'P4-FR-01', 'A fraction of a set', 'What is 3/4 of 20?', '["Share 20 into 4 equal groups.","20 ÷ 4 = 5, so one quarter is 5.","Take three of those groups.","3 × 5 = 15, so 3/4 of 20 is 15."]', 2),
  ('wk-p5-dec', 'mathematics', 5, 'P5-DC-01', 'Multiplying a decimal by ten', 'What is 3.4 × 10?', '["Every digit moves one place to the left.","3.4 becomes 34.","Check: 3.4 × 10 = 34."]', 3),
  ('wk-p6-frac', 'mathematics', 6, 'P6-FR-01', 'Adding unlike fractions', 'What is 1/2 + 1/3?', '["The denominators differ, so make them the same.","The lowest common denominator of 2 and 3 is 6.","Rewrite: 1/2 = 3/6 and 1/3 = 2/6.","Add the numerators: 3 + 2 = 5. Keep 6.","5/6 is already simplest, so the answer is 5/6."]', 4)
ON CONFLICT(id) DO NOTHING;

INSERT INTO stories (id, title, summary, body, minutes, level_min, level_max, sort_order) VALUES
  ('story-bar-model', 'The bar model bakery', 'How four friends shared a tray of buns fairly.', 'The four friends had one tray of twelve buns. Nobody wanted to argue, so they drew a bar and cut it into four equal parts. Each part held three buns. One friend said she was still hungry, so they drew the same bar again with one part shaded twice. That was the same as saying three quarters of the tray went to her. When they looked at the drawing, the numbers were easy: a bar model turns a word problem into something you can see.', 3, 1, 6, 1),
  ('story-percent-sale', 'The ten per cent sale', 'A shop, a discount and a percentage that finally made sense.', 'A book cost twenty dollars. The shop offered ten per cent off. Ten per cent means ten out of every hundred, so the discount was two dollars. The friend who did not trust percentages worked it out the long way and got the same answer. The lesson stayed: a percentage is just a fraction with a hundred underneath it.', 3, 3, 6, 2),
  ('story-unit-rate', 'The swimming lane mystery', 'Two swimmers, two lanes, one fair comparison.', 'Two swimmers raced twenty-five metre lanes. One swam ten lanes, the other twelve, but they took different times. To compare fairly they worked out the time for one lane each. Dividing a total by the number of parts is what a unit rate does, and it settled the argument without another race.', 4, 4, 6, 3)
ON CONFLICT(id) DO NOTHING;

INSERT INTO pets (id, name, emoji, price, blurb, sort_order) VALUES
  ('pet-lumi', 'Lumi the cat', '🐱', 6, 'A calm companion who naps while you work.', 1),
  ('pet-pebble', 'Pebble the turtle', '🐢', 10, 'Slow and steady, like good practice.', 2),
  ('pet-pip', 'Pip the bird', '🐦', 14, 'Chirps when you finish a lesson.', 3),
  ('pet-fern', 'Fern the fox', '🦊', 20, 'A clever friend for tricky topics.', 4)
ON CONFLICT(id) DO NOTHING;

INSERT INTO announcements (id, title, body, audience, kind, starts_at, ends_at, created_by) VALUES
  ('ann-fractions-check', 'Fractions check on Friday', 'We will run a short fractions check in class this Friday. Practise "Check what I know" twice before then.', 'student', 'upcoming', datetime('now'), datetime('now', '+14 days'), 'system'),
  ('ann-parent-weekly', 'Weekly practice summary', 'Parents can open the family view to see how much practice their learner completed this week.', 'parent', 'update', datetime('now'), NULL, 'system'),
  ('ann-teacher-share', 'Share a topic with your class', 'Teachers can post an update for their linked learners from the teacher view.', 'teacher', 'update', datetime('now'), NULL, 'system')
ON CONFLICT(id) DO NOTHING;
