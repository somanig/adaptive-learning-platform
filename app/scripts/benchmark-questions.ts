import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase } from '../server/db/database';
import { applyMigrations } from '../server/db/migrations';
import { reviewQueue } from '../server/review';
import { newId } from '../server/ids';

/**
 * Fills a throwaway database with generated fake questions and times the queue
 * query. Never runs against the working database or any live system.
 */
const rowsArg = process.argv.find((arg) => arg.startsWith('--rows='));
const rows = rowsArg ? Number(rowsArg.split('=')[1]) : 20_000;

const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'medhora-bench-'));
const dbPath = path.join(directory, 'bench.db');
const db = openDatabase(dbPath);
applyMigrations(db, { dbPath, backup: () => 'benchmark:no-restore-point' });

const at = new Date().toISOString();
db.run(
  'INSERT INTO topics (id, subject, level, strand, name, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ['top_bench', 'maths', 'P6', 'Fractions & Decimals', 'Benchmark topic', 'approved', at],
);
db.run(
  'INSERT INTO objectives (id, topic_id, code, title, level, strand, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  ['obj_bench', 'top_bench', 'BENCH-01', 'Benchmark objective', 'P6', 'Fractions & Decimals', 'draft', at],
);

const insert = (index: number): void => {
  const stamp = new Date(Date.now() - index * 1000).toISOString();
  db.run(
    `INSERT INTO questions (id, topic_id, objective_id, level, strand, stem, answer, distractors_json,
      status, source, served_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    [
      newId('q'),
      'top_bench',
      'obj_bench',
      'P6',
      'Fractions & Decimals',
      `What is ${index % 9}/10 + 1/10?`,
      `${(index % 9) + 1}/10`,
      '[]',
      index % 2 === 0 ? 'draft' : 'released',
      'bank',
      stamp,
    ],
  );
};

const started = Date.now();
db.exec('BEGIN');
for (let index = 0; index < rows; index += 1) insert(index);
db.exec('COMMIT');
const insertMs = Date.now() - started;

const ctx = { db, clock: (): Date => new Date() };
const firstPage = Date.now();
const page = reviewQueue(ctx, 25, null);
const firstMs = Date.now() - firstPage;

const secondPage = Date.now();
const next = reviewQueue(ctx, 25, page.nextCursor);
const secondMs = Date.now() - secondPage;

const plan = db.all(
  `EXPLAIN QUERY PLAN SELECT id FROM questions WHERE source = 'bank' AND status IN ('draft','in_review') ORDER BY created_at DESC, id DESC LIMIT 26`,
);

console.log(`rows inserted: ${rows} in ${insertMs} ms`);
console.log(`first page: ${page.items.length} items in ${firstMs} ms`);
console.log(`second page: ${next.items.length} items in ${secondMs} ms`);
console.log('query plan:');
for (const row of plan) console.log(`  ${String(row.detail)}`);
db.close();
fs.rmSync(directory, { recursive: true, force: true });
