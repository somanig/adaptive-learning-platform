import { createClient } from '@libsql/client';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const migrationsDir = join(root, 'migrations');

const TOTAL_QUESTIONS = 1_000_000;
const TOPICS = 1_000;
const QUESTIONS_PER_TOPIC = TOTAL_QUESTIONS / TOPICS;

function migrationFiles() {
  return ['0001_users_and_profiles.sql', '0002_subjects.sql', '0003_curriculum.sql',
    '0004_practice.sql', '0005_medhora_profiles.sql', '0006_guardian.sql',
    '0007_practice_questions.sql', '0008_learner_login_activity.sql',
    '0009_content_review_release.sql'];
}

async function applyFiles(db, files) {
  for (const file of files) {
    const sql = readFileSync(join(migrationsDir, file), 'utf8');
    await db.executeMultiple(sql);
  }
}

async function seedTopics(db) {
  const stmts = [];
  for (let t = 0; t < TOPICS; t++) {
    const id = `topic-${t}`;
    stmts.push({
      sql: `INSERT INTO topics(id,objective_id,digest,objective_json,question_count) VALUES(?,?,?,?,?)`,
      args: [id, 'objective-' + id, 'v1', JSON.stringify({ title: 'Topic ' + t, pathway: t % 2 === 0 ? 'P6 Standard' : 'P6 Foundation', level: 6 }), QUESTIONS_PER_TOPIC],
    });
  }
  const chunk = 100;
  for (let i = 0; i < stmts.length; i += chunk) {
    await db.batch(stmts.slice(i, i + chunk), 'write');
  }
}

async function seedQuestions(db) {
  const rowsPerStmt = 1000;
  let values = [];
  async function flushValues() {
    if (!values.length) return;
    const placeholders = values.map(() => '(?,?,?,?,?,?,?,?,?,?,0)').join(',');
    const args = values.flat();
    await db.execute({
      sql: `INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example) VALUES ${placeholders}`,
      args,
    });
    values = [];
  }
  for (let t = 0; t < TOPICS; t++) {
    const topicId = `topic-${t}`;
    for (let q = 0; q < QUESTIONS_PER_TOPIC; q++) {
      const id = `q-${t}-${q}`;
      const publicJson = JSON.stringify({ questionId: id, stem: 'Question ' + id, optionsPublic: [], hintsSafe: {}, format: 'numeric', publicationStatus: 'published', quarantineStatus: 'none', requiresHumanReview: false, isActive: true });
      const privateJson = JSON.stringify({ evaluator: { evaluatorId: 'eval_' + id, evaluatorVersion: '1.0.0', evaluatorType: 'deterministic_numeric', canonicalAnswer: '42', allowEquivalentForms: true }, explanation: 'Explanation.' });
      const reviewJson = JSON.stringify({ prompt: 'Prompt ' + id, answer: '42', options: [], hintLadder: { L0: 'Hint' }, workedSolution: 'Solution.' });
      values.push([id, topicId, 'v1', q, 'guided_practice', 5, publicJson, privateJson, reviewJson, 1]);
      if (values.length >= rowsPerStmt) await flushValues();
    }
  }
  await flushValues();
}

async function seedCurriculum(db) {
  const rows = [];
  for (let level = 1; level <= 6; level++) {
    for (const pathway of level >= 5 ? ['standard', 'foundation'] : ['common']) {
      rows.push({
        sql: `INSERT INTO curriculum(id,subject,level,pathway,content_strand,sub_strand,topic,objective_code,objective_text) VALUES(?,?,?,?,?,?,?,?,?)`,
        args: [`curr-${level}-${pathway}`, 'mathematics', level, pathway, 'strand', 'sub', 'topic', 'OBJ', 'objective text'],
      });
    }
  }
  await db.batch(rows, 'write');
}

async function timeQuery(db, sql, args) {
  const start = process.hrtime.bigint();
  const result = await db.execute({ sql, args });
  const end = process.hrtime.bigint();
  const ms = Number(end - start) / 1e6;
  return { ms, rows: result.rows.length };
}

async function explain(db, sql, args) {
  const result = await db.execute({ sql: 'EXPLAIN QUERY PLAN ' + sql, args });
  return result.rows.map((r) => (r.detail ?? r[3] ?? Object.values(r).join(' '))).join(' ').trim();
}

const queries = [
  { name: 'loadTopic (topics by id)', sql: `SELECT id,digest,objective_json,question_count,release_digest,published_by,published_at FROM topics WHERE id=?`, args: () => ['topic-0'] },
  { name: 'loadQuestions (questions by topic, ordered)', sql: `SELECT id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example,content_review_pass FROM questions WHERE topic_id=? ORDER BY ordinal, id`, args: () => ['topic-0'] },
  { name: 'loadSignoffs (question_signoffs by topic)', sql: `SELECT question_id,topic_id,review_pass,content_hash,decision,comment,reviewer_uid,created_at FROM question_signoffs WHERE topic_id=? ORDER BY question_id, review_pass DESC`, args: () => ['topic-0'] },
  { name: 'getReviewerQueueStatus count', sql: `SELECT count(*) AS count FROM questions q JOIN topics t ON t.id=q.topic_id WHERE t.id=? AND q.digest=t.digest AND q.valid=1 AND NOT EXISTS(SELECT 1 FROM reviews r WHERE r.question_id=q.id AND r.digest=t.digest AND r.dimension=? AND r.uid=?)`, args: () => ['topic-0', 'curriculum', 'reviewer-1'] },
  { name: 'getReviewerQueueStatus next ordinal', sql: `SELECT q.ordinal FROM questions q JOIN topics t ON t.id=q.topic_id WHERE t.id=? AND q.digest=t.digest AND q.valid=1 AND NOT EXISTS(SELECT 1 FROM reviews r WHERE r.question_id=q.id AND r.digest=t.digest AND r.dimension=? AND r.uid=?) ORDER BY q.ordinal LIMIT 1`, args: () => ['topic-0', 'curriculum', 'reviewer-1'] },
  { name: 'getReviewPage (topic + ordinal)', sql: `SELECT q.id,q.review_json,t.digest,t.objective_json,t.question_count,t.release_digest FROM questions q JOIN topics t ON t.id=q.topic_id WHERE t.id=? AND q.ordinal=? AND q.digest=t.digest`, args: () => ['topic-0', 0] },
  { name: 'listTopicReleaseGates (topics ordered)', sql: `SELECT id,digest,objective_json,question_count,release_digest,published_by,published_at FROM topics ORDER BY id`, args: () => [] },
  { name: 'released-topic read', sql: `SELECT id,digest,objective_json,question_count,release_digest FROM topics WHERE release_digest = digest`, args: () => [] },
  { name: 'curriculum by level and pathway', sql: `SELECT id, subject, level, pathway, content_strand, sub_strand, topic, objective_code, objective_text, notes FROM curriculum WHERE level = ? AND pathway = ?`, args: () => [6, 'standard'] },
];

async function main() {
  const dir = mkdtempSync(join(tmpdir(), 'medhora-qbank-bench-'));
  const dbPath = join(dir, 'bench.db');
  const db = createClient({ url: 'file:' + dbPath });

  console.log('Applying baseline migrations (0001-0009)...');
  await applyFiles(db, migrationFiles());

  console.log('Seeding topics, curriculum...');
  await seedTopics(db);
  await seedCurriculum(db);

  console.log(`Seeding ${TOTAL_QUESTIONS} questions...`);
  const seedStart = process.hrtime.bigint();
  await seedQuestions(db);
  const seedMs = Number(process.hrtime.bigint() - seedStart) / 1e6;
  console.log(`Seed done in ${seedMs.toFixed(0)} ms`);

  await db.execute('SELECT count(*) FROM questions');

  console.log('\n=== WITHOUT new indexes (0010) ===');
  const without = [];
  for (const q of queries) {
    const args = q.args();
    const plan = await explain(db, q.sql, args);
    const times = [];
    for (let i = 0; i < 3; i++) {
      const r = await timeQuery(db, q.sql, args);
      times.push(r.ms);
    }
    times.sort((a, b) => a - b);
    const ms = times[0];
    const r = await timeQuery(db, q.sql, args);
    without.push({ name: q.name, ms, rows: r.rows, plan });
    console.log(`${q.name}: ${ms.toFixed(2)} ms, rows=${r.rows}`);
    console.log('  plan: ' + plan);
  }

  console.log('\nApplying migration 0010 (new indexes)...');
  const idxSql = readFileSync(join(migrationsDir, '0010_question_bank_indexes.sql'), 'utf8');
  const idxStart = process.hrtime.bigint();
  await db.executeMultiple(idxSql);
  const idxMs = Number(process.hrtime.bigint() - idxStart) / 1e6;
  console.log(`Indexes created in ${idxMs.toFixed(0)} ms`);

  console.log('\n=== WITH new indexes (0010) ===');
  const withIdx = [];
  for (const q of queries) {
    const args = q.args();
    const plan = await explain(db, q.sql, args);
    const times = [];
    for (let i = 0; i < 3; i++) {
      const r = await timeQuery(db, q.sql, args);
      times.push(r.ms);
    }
    times.sort((a, b) => a - b);
    const ms = times[0];
    const r = await timeQuery(db, q.sql, args);
    withIdx.push({ name: q.name, ms, rows: r.rows, plan });
    console.log(`${q.name}: ${ms.toFixed(2)} ms, rows=${r.rows}`);
    console.log('  plan: ' + plan);
  }

  console.log('\n=== SUMMARY ===');
  console.log('Query | without (ms) | with (ms) | rows');
  for (let i = 0; i < queries.length; i++) {
    console.log(`${queries[i].name} | ${without[i].ms.toFixed(2)} | ${withIdx[i].ms.toFixed(2)} | ${withIdx[i].rows}`);
  }

  db.close();
  rmSync(dir, { recursive: true, force: true });
  console.log('\nScratch database removed.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});