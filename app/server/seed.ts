import type { Ctx } from './audit';
import { recordAudit } from './audit';
import { createUserRow, type Role } from './auth';
import { newId } from './ids';
import { setFlag, FLAGS } from './flags';
import type { Database } from './db/database';

const DEMO_PASSCODES = {
  admin: 'demo-admin-1',
  reviewer: 'demo-reviewer-1',
  guardian: 'demo-guardian-1',
  guardianTwo: 'demo-guardian-2',
  student: 'demo-student-1',
  studentTwo: 'demo-student-2',
} as const;

interface SeedUser {
  role: Role;
  displayName: string;
  username: string;
  passcode: string;
}

const USERS: SeedUser[] = [
  { role: 'admin', displayName: 'Admin (demo)', username: 'admin.demo', passcode: DEMO_PASSCODES.admin },
  { role: 'reviewer', displayName: 'Reviewer (demo)', username: 'reviewer.demo', passcode: DEMO_PASSCODES.reviewer },
  { role: 'guardian', displayName: 'Guardian One (demo)', username: 'guardian.demo', passcode: DEMO_PASSCODES.guardian },
  { role: 'guardian', displayName: 'Guardian Two (demo)', username: 'guardian.two', passcode: DEMO_PASSCODES.guardianTwo },
  { role: 'student', displayName: 'Learner One (demo)', username: 'student.demo', passcode: DEMO_PASSCODES.student },
  { role: 'student', displayName: 'Learner Two (demo)', username: 'student.two', passcode: DEMO_PASSCODES.studentTwo },
];

interface SeedQuestion {
  objectiveCode: string;
  stem: string;
  answer: string;
  distractors: string[];
  status: 'draft' | 'released';
}

const QUESTIONS: SeedQuestion[] = [
  {
    objectiveCode: 'P6-FR-01',
    stem: 'What is 1/2 + 1/4? Give your answer as a fraction in its simplest form.',
    answer: '3/4',
    distractors: ['2/6', '1/6', '4/8'],
    status: 'released',
  },
  {
    objectiveCode: 'P6-FR-01',
    stem: 'What is 3/5 of 20?',
    answer: '12',
    distractors: ['15', '10', '8'],
    status: 'released',
  },
  {
    objectiveCode: 'P6-FR-01',
    stem: 'What is 2/3 + 1/6? Give your answer as a fraction in its simplest form.',
    answer: '5/6',
    distractors: ['3/9', '3/6', '1/2'],
    status: 'released',
  },
  {
    objectiveCode: 'P6-FR-01',
    stem: 'What is 5/8 − 1/4? Give your answer as a fraction in its simplest form.',
    answer: '3/8',
    distractors: ['4/4', '1/2', '6/8'],
    status: 'released',
  },
  {
    objectiveCode: 'P6-FR-02',
    stem: 'What is 2/3 × 3/4? Give your answer as a fraction in its simplest form.',
    answer: '1/2',
    distractors: ['6/7', '5/12', '2/4'],
    status: 'draft',
  },
  {
    objectiveCode: 'P6-FR-02',
    stem: 'What is 1/2 ÷ 1/4?',
    answer: '2',
    distractors: ['1/8', '4', '1/2'],
    status: 'draft',
  },
  {
    objectiveCode: 'P6-FR-02',
    stem: 'What is 3/4 × 8?',
    answer: '6',
    distractors: ['24', '4', '8'],
    status: 'draft',
  },
  {
    objectiveCode: 'P6-FR-02',
    stem: 'What is 2/5 ÷ 4? Give your answer as a fraction in its simplest form.',
    answer: '1/10',
    distractors: ['8/5', '2/9', '1/5'],
    status: 'draft',
  },
];

interface SeedTemplate {
  name: string;
  version: string;
  objectiveCode: string;
}

const TEMPLATE_SEED: SeedTemplate[] = [
  { name: 'add_unlike_fractions', version: '1.0.0', objectiveCode: 'P6-FR-01' },
  { name: 'add_within_20', version: '1.0.0', objectiveCode: 'P1-WN-01' },
  { name: 'times_table_6_to_9', version: '1.0.0', objectiveCode: 'P3-WN-01' },
];

function insertTopic(ctx: Ctx, id: string, level: string, strand: string, name: string): void {
  ctx.db.run(
    'INSERT INTO topics (id, subject, level, strand, name, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, 'maths', level, strand, name, 'approved', ctx.clock().toISOString()],
  );
}

function insertObjective(
  ctx: Ctx,
  id: string,
  topicId: string,
  code: string,
  title: string,
  level: string,
  strand: string,
  status: string,
): void {
  ctx.db.run(
    'INSERT INTO objectives (id, topic_id, code, title, level, strand, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, topicId, code, title, level, strand, status, ctx.clock().toISOString()],
  );
}

export interface SeedResult {
  seeded: boolean;
  users: Record<string, string>;
}

/**
 * Synthetic demo data only: made-up names, made-up codes, no real child data.
 * Runs once; a database that already has users is left alone.
 */
export function seedDemoData(ctx: Ctx): SeedResult {
  const existing = ctx.db.get('SELECT COUNT(*) AS total FROM users');
  if (existing && Number(existing.total) > 0) return { seeded: false, users: {} };

  const at = ctx.clock().toISOString();
  const userIds: Record<string, string> = {};
  for (const user of USERS) {
    userIds[user.username] = createUserRow(ctx, {
      role: user.role,
      displayName: user.displayName,
      username: user.username,
      passcode: user.passcode,
    });
  }

  const reviewerId = userIds['reviewer.demo'] as string;
  const guardianTwoId = userIds['guardian.two'] as string;
  const adminId = userIds['admin.demo'] as string;

  // Students
  const studentOne = 'stu_demo_one';
  const studentTwo = 'stu_demo_two';
  ctx.db.run('INSERT INTO students (id, user_id, level, is_test, created_at) VALUES (?, ?, ?, 1, ?)', [
    studentOne,
    userIds['student.demo'],
    'P6',
    at,
  ]);
  ctx.db.run('INSERT INTO students (id, user_id, level, is_test, created_at) VALUES (?, ?, ?, 1, ?)', [
    studentTwo,
    userIds['student.two'],
    'P6',
    at,
  ]);

  // Content: one test topic per level, small made-up bank.
  insertTopic(ctx, 'top_p6_fractions', 'P6', 'Fractions & Decimals', 'Fractions (test topic)');
  insertTopic(ctx, 'top_p1_whole', 'P1', 'Whole Numbers', 'Addition within 20 (test topic)');
  insertTopic(ctx, 'top_p3_whole', 'P3', 'Whole Numbers', 'Multiplication tables (test topic)');
  insertObjective(ctx, 'obj_p6_fr_01', 'top_p6_fractions', 'P6-FR-01', 'Add and subtract unlike fractions', 'P6', 'Fractions & Decimals', 'released');
  insertObjective(ctx, 'obj_p6_fr_02', 'top_p6_fractions', 'P6-FR-02', 'Multiply and divide fractions', 'P6', 'Fractions & Decimals', 'draft');
  insertObjective(ctx, 'obj_p1_wn_01', 'top_p1_whole', 'P1-WN-01', 'Add numbers within 20', 'P1', 'Whole Numbers', 'approved');
  insertObjective(ctx, 'obj_p3_wn_01', 'top_p3_whole', 'P3-WN-01', 'Multiply using tables 6 to 9', 'P3', 'Whole Numbers', 'approved');

  for (const template of TEMPLATE_SEED) {
    const objective = ctx.db.get('SELECT id FROM objectives WHERE code = ?', [template.objectiveCode]);
    ctx.db.run(
      `INSERT INTO templates (id, objective_id, name, version, status, approved_by, approved_at, created_at)
       VALUES (?, ?, ?, ?, 'approved', ?, ?, ?)`,
      [newId('tpl'), String(objective?.id), template.name, template.version, reviewerId, at, at],
    );
    recordAudit(ctx, reviewerId, 'template.approved', template.name);
  }

  const objectiveIdByCode = new Map<string, string>();
  for (const row of ctx.db.all('SELECT id, code FROM objectives')) {
    objectiveIdByCode.set(String(row.code), String(row.id));
  }

  for (const question of QUESTIONS) {
    const objectiveId = objectiveIdByCode.get(question.objectiveCode) ?? '';
    const objective = ctx.db.get('SELECT topic_id, level, strand FROM objectives WHERE id = ?', [objectiveId]);
    const questionId = newId('q');
    ctx.db.run(
      `INSERT INTO questions (id, topic_id, objective_id, level, strand, stem, answer, distractors_json,
        status, source, served_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'bank', 0, ?)`,
      [
        questionId,
        String(objective?.topic_id ?? ''),
        objectiveId,
        String(objective?.level ?? 'P6'),
        String(objective?.strand ?? 'Fractions & Decimals'),
        question.stem,
        question.answer,
        JSON.stringify(question.distractors),
        question.status,
        at,
      ],
    );
    if (question.status === 'released') {
      ctx.db.run(
        'INSERT INTO review_decisions (id, question_id, reviewer_user_id, decision, note, at) VALUES (?, ?, ?, ?, ?, ?)',
        [newId('rvd'), questionId, reviewerId, 'approved', 'Seeded demo sign-off', at],
      );
    }
  }

  // One released objective, so a check session works from the first run.
  ctx.db.run(
    "INSERT INTO releases (id, target_type, target_id, actor_user_id, status, at) VALUES (?, 'objective', ?, ?, 'released', ?)",
    [newId('rel'), 'obj_p6_fr_01', reviewerId, at],
  );
  recordAudit(ctx, reviewerId, 'objective.released', 'obj_p6_fr_01');

  // Guardian Two is linked to Learner Two with practice consent, so the
  // isolation and deletion checks have a second family to work with.
  ctx.db.run(
    "INSERT INTO guardian_links (id, guardian_user_id, student_id, status, created_at) VALUES (?, ?, ?, 'active', ?)",
    [newId('glk'), guardianTwoId, studentTwo, at],
  );
  ctx.db.run(
    `INSERT INTO consents (id, student_id, guardian_user_id, scope, status, granted_at, withdrawn_at, created_at)
     VALUES (?, ?, ?, 'practice', 'granted', ?, NULL, ?)`,
    [newId('con'), studentTwo, guardianTwoId, at, at],
  );

  // Share codes: Learner One is not linked yet, so the blocked screen shows this.
  ctx.db.run('INSERT INTO link_codes (id, student_id, code, status, created_at) VALUES (?, ?, ?, ?, ?)', [
    newId('lnk'),
    studentOne,
    'FROG-2468',
    'active',
    at,
  ]);
  ctx.db.run('INSERT INTO link_codes (id, student_id, code, status, created_at) VALUES (?, ?, ?, ?, ?)', [
    newId('lnk'),
    studentTwo,
    'OWL-1357',
    'used',
    at,
  ]);

  // Flags: off by default in code; the demo admin switches the ones the demo uses on.
  for (const name of [
    FLAGS.studentPractice,
    FLAGS.guardianPortal,
    FLAGS.reviewerScreens,
    FLAGS.adminScreens,
    FLAGS.generationGlobal,
  ]) {
    setFlag(ctx, adminId, name, true);
  }

  recordAudit(ctx, 'system', 'demo.seeded', 'synthetic-data-only');
  return { seeded: true, users: userIds };
}

export function seedDatabase(db: Database, clock: () => Date = (): Date => new Date()): SeedResult {
  return seedDemoData({ db, clock });
}
