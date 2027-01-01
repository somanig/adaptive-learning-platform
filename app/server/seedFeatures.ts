import type { Ctx } from './audit';
import { recordAudit } from './audit';
import { createUserRow } from './auth';
import { newId } from './ids';
import { FLAGS, setFlag } from './flags';
import { ADMIN_EMAILS } from './roles';

/**
 * Demo content for the wider app: subjects, video lessons, worked examples,
 * stories, the pet shop, updates, friends and the study circle. Synthetic only —
 * no real child data, no real names.
 *
 * Idempotent: each block only writes when its table is still empty, so an
 * existing database picks the new material up on the next start.
 */
export interface FeatureSeedResult {
  seeded: boolean;
  admins: string[];
}

interface BankEntry {
  subject: string;
  level: string;
  code: string;
  title: string;
  strand: string;
  items: { stem: string; answer: string; distractors: string[] }[];
}

const SUBJECTS = [
  { slug: 'maths', name: 'Maths', blurb: 'Numbers, fractions, shapes and word problems.', accent: '#0b4f6c', sort: 1 },
  { slug: 'english', name: 'English', blurb: 'Reading, grammar, spelling and comprehension.', accent: '#7c3aed', sort: 2 },
  { slug: 'science', name: 'Science', blurb: 'Living things, matter, forces and energy.', accent: '#0f766e', sort: 3 },
];

const EXTRA_BANK: BankEntry[] = [
  {
    subject: 'maths',
    level: 'P6',
    code: 'P6-WN-01',
    title: 'Fraction word problems',
    strand: 'Whole Numbers',
    items: [
      { stem: 'A bottle holds 3/4 litre of water. You drink 1/4 litre. How much is left, in litres?', answer: '1/2', distractors: ['1/4', '2/4', '3/8'] },
      { stem: 'A ribbon is 2/3 m long. You cut off 1/6 m. How long is the ribbon now?', answer: '1/2', distractors: ['1/3', '1/6', '5/6'] },
      { stem: 'Ravi ate 1/8 of a cake and Mei ate 3/8. What fraction of the cake did they eat altogether?', answer: '1/2', distractors: ['4/16', '3/8', '2/8'] },
    ],
  },
  {
    subject: 'maths',
    level: 'P5',
    code: 'P5-DC-01',
    title: 'Decimals and place value',
    strand: 'Decimals',
    items: [
      { stem: 'What is 0.7 + 0.45?', answer: '1.15', distractors: ['1.12', '0.115', '1.5'] },
      { stem: 'Which is bigger: 0.6 or 0.58? Write the bigger one.', answer: '0.6', distractors: ['0.58', 'same', '0.5'] },
      { stem: 'What is 3.2 x 10?', answer: '32', distractors: ['3.20', '320', '0.32'] },
    ],
  },
  {
    subject: 'maths',
    level: 'P4',
    code: 'P4-WN-02',
    title: 'Multiplication and division facts',
    strand: 'Whole Numbers',
    items: [
      { stem: 'What is 7 x 8?', answer: '56', distractors: ['54', '63', '48'] },
      { stem: 'What is 72 divided by 9?', answer: '8', distractors: ['7', '9', '6'] },
      { stem: 'What is 6 x 9?', answer: '54', distractors: ['45', '56', '63'] },
    ],
  },
  {
    subject: 'english',
    level: 'P6',
    code: 'P6-EN-01',
    title: 'Grammar and vocabulary',
    strand: 'Grammar',
    items: [
      { stem: 'Which word in this sentence is the verb? "The children ran quickly to the gate."', answer: 'ran', distractors: ['children', 'quickly', 'gate'] },
      { stem: 'Choose the correct word: "She has ___ her homework already." (do)', answer: 'done', distractors: ['did', 'doing', 'does'] },
      { stem: 'Which word means the opposite of "generous"?', answer: 'stingy', distractors: ['kind', 'helpful', 'giving'] },
    ],
  },
  {
    subject: 'english',
    level: 'P5',
    code: 'P5-EN-01',
    title: 'Comprehension clues',
    strand: 'Comprehension',
    items: [
      { stem: 'In "The wind howled and the shutters rattled", how was the weather?', answer: 'stormy', distractors: ['calm', 'sunny', 'snowy'] },
      { stem: 'Which word is a synonym of "brave"?', answer: 'courageous', distractors: ['afraid', 'tired', 'quiet'] },
      { stem: 'Choose the correct punctuation: "Where is my bag___"', answer: '?', distractors: ['.', ',', '!'] },
    ],
  },
  {
    subject: 'english',
    level: 'P4',
    code: 'P4-EN-01',
    title: 'Grammar basics',
    strand: 'Grammar',
    items: [
      { stem: 'Which word is a noun? "The puppy slept quietly."', answer: 'puppy', distractors: ['slept', 'quietly', 'the'] },
      { stem: 'Choose the correct word: "They ___ going to the park." (be)', answer: 'are', distractors: ['is', 'am', 'was'] },
      { stem: 'Which sentence is in the past tense?', answer: 'We walked home.', distractors: ['We walk home.', 'We are walking home.', 'We will walk home.'] },
    ],
  },
  {
    subject: 'science',
    level: 'P6',
    code: 'P6-SC-01',
    title: 'Energy and life cycles',
    strand: 'Energy',
    items: [
      { stem: 'What is the main source of energy for plants to make food?', answer: 'sunlight', distractors: ['soil', 'water', 'air'] },
      { stem: 'Which stage comes after a caterpillar in a butterfly life cycle?', answer: 'pupa', distractors: ['egg', 'butterfly', 'larva'] },
      { stem: 'A bulb changes electrical energy mainly into which energy?', answer: 'light', distractors: ['sound', 'food', 'magnetism'] },
    ],
  },
  {
    subject: 'science',
    level: 'P5',
    code: 'P5-SC-01',
    title: 'Matter and forces',
    strand: 'Matter',
    items: [
      { stem: 'Which of these is a gas at room temperature?', answer: 'oxygen', distractors: ['ice', 'sand', 'water'] },
      { stem: 'What force pulls a dropped ball towards the ground?', answer: 'gravity', distractors: ['friction', 'magnetism', 'tension'] },
      { stem: 'Water changes from liquid to gas by which process?', answer: 'evaporation', distractors: ['freezing', 'melting', 'condensation'] },
    ],
  },
  {
    subject: 'science',
    level: 'P4',
    code: 'P4-SC-01',
    title: 'Living things',
    strand: 'Living Things',
    items: [
      { stem: 'Which of these is a living thing?', answer: 'fern', distractors: ['rock', 'cup', 'cloud'] },
      { stem: 'What do plants need to make their own food?', answer: 'light', distractors: ['salt', 'plastic', 'soap'] },
      { stem: 'Which body part pumps blood around the body?', answer: 'heart', distractors: ['lungs', 'stomach', 'brain'] },
    ],
  },
];

const LESSONS: { subject: string; level: string; code: string; title: string; provider: string; url: string; minutes: number; blurb: string }[] = [
  { subject: 'maths', level: 'P6', code: 'P6-FR-01', title: 'Adding and subtracting unlike fractions', provider: 'Khan Academy', url: 'https://www.khanacademy.org/math/arithmetic/fraction-arithmetic', minutes: 8, blurb: 'Watch a worked example, then come back and try three questions.' },
  { subject: 'maths', level: 'P6', code: 'P6-WN-01', title: 'Fraction word problems', provider: 'YouTube', url: 'https://www.youtube.com/results?search_query=fraction+word+problems+primary+6', minutes: 6, blurb: 'A video search for Primary 6 fraction word problems.' },
  { subject: 'maths', level: 'P5', code: 'P5-DC-01', title: 'Decimals: adding and multiplying by ten', provider: 'YouTube', url: 'https://www.youtube.com/results?search_query=adding+decimals+primary+5', minutes: 5, blurb: 'Practise reading place value in decimals.' },
  { subject: 'maths', level: 'P4', code: 'P4-WN-02', title: 'Times tables 6 to 9', provider: 'YouTube', url: 'https://www.youtube.com/results?search_query=times+tables+6+to+9+song', minutes: 4, blurb: 'Songs and drills for the trickier tables.' },
  { subject: 'english', level: 'P6', code: 'P6-EN-01', title: 'Verbs, tenses and tricky words', provider: 'YouTube', url: 'https://www.youtube.com/results?search_query=verbs+and+tenses+primary+6+english', minutes: 7, blurb: 'Spot the verb, then check the tense.' },
  { subject: 'english', level: 'P5', code: 'P5-EN-01', title: 'Reading comprehension clues', provider: 'Khan Academy', url: 'https://www.khanacademy.org/ela', minutes: 9, blurb: 'Use clues in the sentence to work out meaning.' },
  { subject: 'english', level: 'P4', code: 'P4-EN-01', title: 'Nouns and past tense', provider: 'YouTube', url: 'https://www.youtube.com/results?search_query=nouns+and+past+tense+for+kids', minutes: 5, blurb: 'A short grammar warm-up.' },
  { subject: 'science', level: 'P6', code: 'P6-SC-01', title: 'Energy and life cycles', provider: 'YouTube', url: 'https://www.youtube.com/results?search_query=energy+and+life+cycles+primary+6+science', minutes: 8, blurb: 'Where energy comes from and how living things change.' },
  { subject: 'science', level: 'P5', code: 'P5-SC-01', title: 'States of matter and forces', provider: 'Khan Academy', url: 'https://www.khanacademy.org/science', minutes: 10, blurb: 'Solids, liquids, gases and the forces around us.' },
  { subject: 'science', level: 'P4', code: 'P4-SC-01', title: 'Living and non-living things', provider: 'YouTube', url: 'https://www.youtube.com/results?search_query=living+and+non+living+things+primary+4', minutes: 6, blurb: 'What makes something alive.' },
];

const WORKED: { code: string; subject: string; level: string; title: string; prompt: string; steps: string[] }[] = [
  {
    code: 'P6-FR-01',
    subject: 'maths',
    level: 'P6',
    title: 'Adding unlike fractions, step by step',
    prompt: 'What is 1/2 + 1/3?',
    steps: [
      'The denominators are different, so first make them the same.',
      'The lowest common denominator of 2 and 3 is 6.',
      'Change 1/2 into 3/6 and 1/3 into 2/6.',
      'Add the numerators: 3 + 2 = 5. Keep the denominator: 5/6.',
      '5/6 is already in its simplest form, so the answer is 5/6.',
    ],
  },
  {
    code: 'P6-EN-01',
    subject: 'english',
    level: 'P6',
    title: 'Finding the verb in a sentence',
    prompt: 'Which word is the verb? "The children ran quickly to the gate."',
    steps: [
      'A verb is the doing word: it tells you what happens.',
      '"children" is a naming word (noun).',
      '"quickly" describes how something is done (adverb).',
      '"gate" is a naming word (noun).',
      '"ran" is the action, so "ran" is the verb.',
    ],
  },
  {
    code: 'P6-SC-01',
    subject: 'science',
    level: 'P6',
    title: 'Tracing energy to its source',
    prompt: 'Why is the Sun called the main source of energy for plants?',
    steps: [
      'Plants make their own food using light, water and air.',
      'That process is called photosynthesis.',
      'The light comes from the Sun.',
      'Animals eat plants, so the Sun is at the start of most food chains.',
      'That is why the Sun is called the main source of energy.',
    ],
  },
];

const STORIES: { title: string; subject: string; level: string; body: string; question: string; answer: string; minutes: number }[] = [
  {
    title: 'The Mango Tree Meeting',
    subject: 'maths',
    level: 'P6',
    body: 'Mei and her brother had a mango tree with 24 mangoes. They picked 3/8 of them before lunch. After lunch they picked half of what was left. Mei wrote the sums on a slate so they would not forget.',
    question: 'How many mangoes did they pick before lunch?',
    answer: '9',
    minutes: 3,
  },
  {
    title: 'The Quiet Library',
    subject: 'english',
    level: 'P6',
    body: 'The library was so quiet that Aiman could hear the clock ticking. He found a book about the sea and read it until the lights flickered. When the librarian called "Closing time!", he jumped.',
    question: 'Which word in the story tells you the library was very quiet? (Write the word the writer used to describe it.)',
    answer: 'quiet',
    minutes: 3,
  },
  {
    title: 'A Puddle in the Sun',
    subject: 'science',
    level: 'P6',
    body: 'After the rain, a puddle sat on the hot pavement. By the afternoon it had disappeared. Priya said the water had not vanished — it had gone into the air.',
    question: 'What is the process called when water changes into a gas?',
    answer: 'evaporation',
    minutes: 3,
  },
  {
    title: 'The Tower of Blocks',
    subject: 'maths',
    level: 'P4',
    body: 'Kai stacked 6 blocks in each of 4 rows. He wanted a tower 30 blocks tall. His sister asked how many more blocks he needed.',
    question: 'How many blocks has Kai stacked so far?',
    answer: '24',
    minutes: 2,
  },
];

const PETS = [
  { name: 'Sleepy Sloth', kind: 'calm', emoji: '🦥', price: 10, blurb: 'Slow and steady. Reminds you to take breaks.' },
  { name: 'Clever Crow', kind: 'clever', emoji: '🐦‍⬛', price: 15, blurb: 'Solves puzzles before breakfast.' },
  { name: 'Brave Tortoise', kind: 'steady', emoji: '🐢', price: 20, blurb: 'Finishes every race it starts.' },
  { name: 'Bright Fox', kind: 'clever', emoji: '🦊', price: 25, blurb: 'Loves fraction problems.' },
  { name: 'Kind Elephant', kind: 'kind', emoji: '🐘', price: 35, blurb: 'Never forgets what you practised.' },
  { name: 'Star Dragon', kind: 'rare', emoji: '🐉', price: 60, blurb: 'Appears after a hundred correct answers.' },
];

const UPDATES: { title: string; body: string; audience: string; kind: 'update' | 'upcoming'; inDays: number }[] = [
  {
    title: 'Fractions check on Friday',
    body: 'We will run a short fractions check in class this Friday. Practise "Check what I know" twice before then — it uses the same kinds of questions.',
    audience: 'students',
    kind: 'upcoming',
    inDays: 3,
  },
  {
    title: 'New video lessons are up',
    body: 'Every subject now has a short video lesson for your level. Open a subject tab, choose Video lesson, and watch before you practise.',
    audience: 'students',
    kind: 'update',
    inDays: 0,
  },
  {
    title: 'Parent-teacher evening next month',
    body: 'Parent-teacher evening is on the first Thursday of next month. You can see your child\'s practice summary and progress any time in the family area.',
    audience: 'parents',
    kind: 'upcoming',
    inDays: 5,
  },
  {
    title: 'Tutor permission is now separate',
    body: 'The helper (AI tutor) now needs its own permission, separate from practice. You can switch it on or off in the family area at any time.',
    audience: 'parents',
    kind: 'update',
    inDays: 0,
  },
  {
    title: 'Class codes for the new term',
    body: 'Teachers: ask each learner for the code on their practice screen to add them to your class. Class lists show practice activity only, never answers.',
    audience: 'teachers',
    kind: 'update',
    inDays: 0,
  },
  {
    title: 'Chill corner and stories are open',
    body: 'Short breathing breaks, stories and the pet shop are open for everyone. Coins are earned by practising and reading.',
    audience: 'all',
    kind: 'update',
    inDays: 0,
  },
];

function hasRows(ctx: Ctx, table: string): boolean {
  const row = ctx.db.get(`SELECT COUNT(*) AS total FROM ${table}`);
  return row ? Number(row.total) > 0 : false;
}

function insertBankEntry(ctx: Ctx, entry: BankEntry, at: string): void {
  const topicId = `top_${entry.code.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  const objectiveId = `obj_${entry.code.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  ctx.db.run(
    'INSERT INTO topics (id, subject, level, strand, name, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [topicId, entry.subject, entry.level, entry.strand, `${entry.title} (demo topic)`, 'released', at],
  );
  ctx.db.run(
    'INSERT INTO objectives (id, topic_id, code, title, level, strand, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [objectiveId, topicId, entry.code, entry.title, entry.level, entry.strand, 'released', at],
  );
  ctx.db.run(
    "INSERT INTO releases (id, target_type, target_id, actor_user_id, status, at) VALUES (?, 'objective', ?, 'system', 'released', ?)",
    [newId('rel'), objectiveId, at],
  );
  for (const item of entry.items) {
    ctx.db.run(
      `INSERT INTO questions (id, topic_id, objective_id, level, strand, stem, answer, distractors_json,
        status, source, served_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'released', 'bank', 0, ?)`,
      [
        newId('q'),
        topicId,
        objectiveId,
        entry.level,
        entry.strand,
        item.stem,
        item.answer,
        JSON.stringify(item.distractors),
        at,
      ],
    );
  }
}

function ensureAdminAccounts(ctx: Ctx, at: string): string[] {
  const created: string[] = [];
  const passcodes = ['medhora-admin-1', 'medhora-admin-2'];
  ADMIN_EMAILS.forEach((email, index) => {
    const existing = ctx.db.get('SELECT id FROM users WHERE email = ? OR username = ?', [email, email]);
    if (existing) return;
    const userId = createUserRow(ctx, {
      role: 'admin',
      displayName: email === ADMIN_EMAILS[0] ? 'Somani (admin)' : 'G K Somani (admin)',
      username: email,
      passcode: passcodes[index] ?? 'medhora-admin-1',
    });
    ctx.db.run("UPDATE users SET email = ?, chosen_role = 'admin', updated_at = ? WHERE id = ?", [
      email,
      at,
      userId,
    ]);
    recordAudit(ctx, 'system', 'admin.provisioned', email);
    created.push(email);
  });
  return created;
}

export function seedFeatureData(ctx: Ctx): FeatureSeedResult {
  const at = ctx.clock().toISOString();
  const admins = ensureAdminAccounts(ctx, at);
  let seeded = admins.length > 0;

  if (!hasRows(ctx, 'subjects')) {
    for (const subject of SUBJECTS) {
      ctx.db.run('INSERT INTO subjects (slug, name, blurb, accent, sort, enabled) VALUES (?, ?, ?, ?, ?, 1)', [
        subject.slug,
        subject.name,
        subject.blurb,
        subject.accent,
        subject.sort,
      ]);
    }
    seeded = true;
  }

  const bankDone = ctx.db.get("SELECT id FROM objectives WHERE code = 'P6-EN-01'");
  if (!bankDone) {
    for (const entry of EXTRA_BANK) insertBankEntry(ctx, entry, at);
    seeded = true;
  }

  if (!hasRows(ctx, 'lessons')) {
    for (const lesson of LESSONS) {
      ctx.db.run(
        `INSERT INTO lessons (id, subject, level, objective_code, title, provider, url, minutes, blurb, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          newId('lsn'),
          lesson.subject,
          lesson.level,
          lesson.code,
          lesson.title,
          lesson.provider,
          lesson.url,
          lesson.minutes,
          lesson.blurb,
          at,
        ],
      );
    }
    seeded = true;
  }

  if (!hasRows(ctx, 'worked_examples')) {
    for (const example of WORKED) {
      ctx.db.run(
        `INSERT INTO worked_examples (id, objective_code, subject, level, title, prompt, steps_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          newId('wke'),
          example.code,
          example.subject,
          example.level,
          example.title,
          example.prompt,
          JSON.stringify(example.steps),
          at,
        ],
      );
    }
    seeded = true;
  }

  if (!hasRows(ctx, 'stories')) {
    for (const story of STORIES) {
      ctx.db.run(
        `INSERT INTO stories (id, title, subject, level, body, question, answer, minutes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [newId('sty'), story.title, story.subject, story.level, story.body, story.question, story.answer, story.minutes, at],
      );
    }
    seeded = true;
  }

  if (!hasRows(ctx, 'pets')) {
    for (const pet of PETS) {
      ctx.db.run('INSERT INTO pets (id, name, kind, emoji, price, blurb) VALUES (?, ?, ?, ?, ?, ?)', [
        newId('pet'),
        pet.name,
        pet.kind,
        pet.emoji,
        pet.price,
        pet.blurb,
      ]);
    }
    seeded = true;
  }

  if (!hasRows(ctx, 'announcements')) {
    for (const update of UPDATES) {
      const startsAt = new Date(ctx.clock().getTime() + update.inDays * 24 * 60 * 60 * 1000).toISOString();
      ctx.db.run(
        `INSERT INTO announcements (id, title, body, audience, kind, starts_at, ends_at, author_user_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, 'system', ?)`,
        [newId('ann'), update.title, update.body, update.audience, update.kind, startsAt, at],
      );
    }
    seeded = true;
  }

  // Admin accounts keep the admin marker, so an admin who views the app as a
  // student can always switch back.
  ctx.db.run(
    "UPDATE users SET chosen_role = 'admin' WHERE role = 'admin' AND (chosen_role IS NULL OR chosen_role <> 'admin')",
  );

  // Flags for the wider app. Enabled for the demo so every area works on first run.
  const adminRow = ctx.db.get("SELECT id FROM users WHERE role = 'admin' AND enabled = 1 ORDER BY created_at LIMIT 1");
  const adminId = adminRow ? String(adminRow.id) : 'system';
  for (const name of [
    FLAGS.tutor,
    FLAGS.chill,
    FLAGS.stories,
    FLAGS.petShop,
    FLAGS.studyCircle,
    FLAGS.lessons,
    FLAGS.donations,
    FLAGS.teacherView,
  ]) {
    const row = ctx.db.get('SELECT name FROM feature_flags WHERE name = ?', [name]);
    if (!row) {
      setFlag(ctx, adminId, name, true);
      seeded = true;
    }
  }

  seeded = seedSocialDemo(ctx, at) || seeded;
  if (seeded) recordAudit(ctx, 'system', 'demo.features_seeded', 'synthetic-data-only');
  return { seeded, admins };
}

/** A little demo social life: two learners who study together, one teacher. */
function seedSocialDemo(ctx: Ctx, at: string): boolean {
  const studentOne = ctx.db.get('SELECT id FROM students WHERE id = ?', ['stu_demo_one']);
  const studentTwo = ctx.db.get('SELECT id FROM students WHERE id = ?', ['stu_demo_two']);
  if (!studentOne || !studentTwo) return false;
  let changed = false;

  const friend = ctx.db.get('SELECT id FROM friendships WHERE requester_student_id = ? AND addressee_student_id = ?', [
    'stu_demo_one',
    'stu_demo_two',
  ]);
  if (!friend) {
    ctx.db.run(
      'INSERT INTO friendships (id, requester_student_id, addressee_student_id, status, created_at, responded_at) VALUES (?, ?, ?, ?, ?, ?)',
      [newId('frd'), 'stu_demo_one', 'stu_demo_two', 'accepted', at, at],
    );
    changed = true;
  }

  const room = ctx.db.get('SELECT id FROM study_rooms WHERE owner_student_id = ?', ['stu_demo_two']);
  if (!room) {
    const roomId = newId('room');
    ctx.db.run(
      'INSERT INTO study_rooms (id, owner_student_id, name, subject, code, goal, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [roomId, 'stu_demo_two', 'Fractions before Friday', 'maths', 'STUDY-42', 'Ten fraction questions each, then compare.', at],
    );
    ctx.db.run('INSERT INTO study_room_members (room_id, student_id, joined_at) VALUES (?, ?, ?)', [
      roomId,
      'stu_demo_two',
      at,
    ]);
    ctx.db.run('INSERT INTO study_room_members (room_id, student_id, joined_at) VALUES (?, ?, ?)', [
      roomId,
      'stu_demo_one',
      at,
    ]);
    ctx.db.run('INSERT INTO study_room_messages (id, room_id, student_id, body, at) VALUES (?, ?, ?, ?, ?)', [
      newId('msg'),
      roomId,
      'stu_demo_two',
      'I am starting with the unlike fractions questions.',
      at,
    ]);
    changed = true;
  }

  // Tutor permission for the linked learner, so the helper can be tried.
  const tutorConsent = ctx.db.get(
    "SELECT id FROM consents WHERE student_id = 'stu_demo_two' AND scope = 'tutor' AND status = 'granted'",
  );
  if (!tutorConsent) {
    const guardian = ctx.db.get(
      "SELECT guardian_user_id FROM guardian_links WHERE student_id = 'stu_demo_two' AND status = 'active'",
    );
    if (guardian) {
      ctx.db.run(
        `INSERT INTO consents (id, student_id, guardian_user_id, scope, status, granted_at, withdrawn_at, created_at)
         VALUES (?, ?, ?, 'tutor', 'granted', ?, NULL, ?)`,
        [newId('con'), 'stu_demo_two', String(guardian.guardian_user_id), at, at],
      );
      changed = true;
    }
  }

  // A demo teacher with the linked learner in their class.
  const teacher = ctx.db.get("SELECT id FROM users WHERE username = 'teacher.demo'");
  if (!teacher) {
    const teacherId = createUserRow(ctx, {
      role: 'guardian',
      displayName: 'Teacher Demo (demo)',
      username: 'teacher.demo',
      passcode: 'demo-teacher-1',
    });
    ctx.db.run("UPDATE users SET is_teacher = 1, chosen_role = 'teacher' WHERE id = ?", [teacherId]);
    ctx.db.run(
      'INSERT INTO class_links (id, teacher_user_id, student_id, status, created_at) VALUES (?, ?, ?, ?, ?)',
      [newId('cls'), teacherId, 'stu_demo_two', 'active', at],
    );
    changed = true;
  }

  return changed;
}
