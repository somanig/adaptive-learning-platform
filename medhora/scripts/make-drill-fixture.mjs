// Builds a small synthetic database for a backup and restore drill.
// Every row is made up. Use it for a local drill when no live database is in
// scope. The drill never reads or writes child data when it runs against this.

import { createClient } from '@libsql/client';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

function parseArgs(argv) {
  const args = { out: undefined };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--out') args.out = argv[index + 1];
  }
  return args;
}

export const FIXTURE_TABLES = `
CREATE TABLE curriculum (
  id TEXT PRIMARY KEY,
  level INTEGER NOT NULL,
  pathway TEXT NOT NULL,
  topic TEXT NOT NULL,
  objective_code TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE practice_questions (
  attempt_id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  curriculum_id TEXT NOT NULL,
  question_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE practice_attempts (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  curriculum_id TEXT NOT NULL,
  question_json TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  answer_text TEXT,
  outcome TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

const TOPICS = [
  { level: 2, pathway: 'common', topic: 'Numbers up to 1000' },
  { level: 2, pathway: 'common', topic: 'Fraction of a Whole' },
  { level: 6, pathway: 'standard', topic: 'Four Operations' },
  { level: 6, pathway: 'standard', topic: 'Angles' },
  { level: 6, pathway: 'standard', topic: 'Ratio' },
  { level: 6, pathway: 'standard', topic: 'Percentage' },
  { level: 6, pathway: 'standard', topic: 'Algebra' },
];

/** Writes the fixture and returns the row counts it created. */
export async function makeDrillFixture(targetPath) {
  mkdirSync(dirname(resolve(targetPath)), { recursive: true });
  const db = createClient({ url: `file:${resolve(targetPath)}` });
  try {
    await db.executeMultiple(FIXTURE_TABLES);
    const statements = [];
    TOPICS.forEach((entry, index) => {
      statements.push({
        sql: 'INSERT INTO curriculum (id, level, pathway, topic, objective_code) VALUES (?, ?, ?, ?, ?)',
        args: [`synthetic-curriculum-${index + 1}`, entry.level, entry.pathway, entry.topic, `SYN-${index + 1}`],
      });
    });
    for (let index = 0; index < 5; index += 1) {
      statements.push({
        sql: 'INSERT INTO practice_questions (attempt_id, uid, curriculum_id, question_json) VALUES (?, ?, ?, ?)',
        args: [
          `synthetic-attempt-${index + 1}`,
          'synthetic-learner',
          'synthetic-curriculum-1',
          JSON.stringify({ text: `What is ${index} + 1?`, answer: String(index + 1) }),
        ],
      });
    }
    for (let index = 0; index < 4; index += 1) {
      statements.push({
        sql: 'INSERT INTO practice_attempts (id, uid, curriculum_id, question_json, difficulty, answer_text, outcome) VALUES (?, ?, ?, ?, ?, ?, ?)',
        args: [
          `synthetic-attempt-${index + 1}`,
          'synthetic-learner',
          'synthetic-curriculum-1',
          '{"text":"synthetic question"}',
          'easy',
          String(index + 1),
          index % 2 === 0 ? 'correct' : 'incorrect',
        ],
      });
    }
    await db.batch(statements, 'write');
    const counts = await db.execute(
      `SELECT (SELECT COUNT(*) FROM curriculum) AS curriculum,
              (SELECT COUNT(*) FROM practice_questions) AS practice_questions,
              (SELECT COUNT(*) FROM practice_attempts) AS practice_attempts`,
    );
    return counts.rows[0];
  } finally {
    db.close();
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.out) {
    console.error('Usage: node scripts/make-drill-fixture.mjs --out <file.db>');
    process.exit(1);
  }
  const counts = await makeDrillFixture(args.out);
  console.log(`Synthetic drill database written to ${resolve(args.out)}`);
  console.log(`Rows: ${JSON.stringify(counts)}`);
}

if (process.argv[1]?.endsWith('make-drill-fixture.mjs')) {
  await main();
}
