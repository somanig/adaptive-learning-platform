// Load the worked examples from data/worked-examples.json into the database.
// Dry run by default. Add --execute to write.
//
//   node medhora/scripts/import-worked-examples.mjs --execute
import { createClient } from '@libsql/client';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const rows = JSON.parse(readFileSync(join(root, 'data', 'worked-examples.json'), 'utf8'));

const problems = [];
for (const row of rows) {
  const ok = row && Number.isInteger(row.level) && row.level >= 1 && row.level <= 6
    && ['common', 'standard', 'foundation'].includes(row.pathway)
    && typeof row.subject === 'string' && row.subject.trim()
    && typeof row.topic === 'string' && row.topic.trim()
    && typeof row.problem === 'string' && row.problem.trim()
    && Array.isArray(row.steps) && row.steps.length >= 2
    && row.steps.every((step) => typeof step === 'string' && step.trim())
    && typeof row.finalAnswer === 'string' && row.finalAnswer.trim();
  if (!ok) problems.push(row);
}
if (problems.length) {
  console.error(`Refusing to load: ${problems.length} malformed records.`);
  process.exit(1);
}

const keys = new Set(rows.map((row) => `${row.level}|${row.pathway}|${row.topic}`));
if (keys.size !== rows.length) {
  console.error('Refusing to load: duplicate level, pathway and topic rows.');
  process.exit(1);
}

console.log(`${rows.length} worked examples ready for ${keys.size} topics.`);

if (!process.argv.includes('--execute')) {
  console.log('Dry run. Add --execute to write to the database.');
  process.exit(0);
}

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;
if (!url) {
  console.error('TURSO_DATABASE_URL is not set.');
  process.exit(1);
}

const db = createClient({ url, authToken });
let written = 0;
for (const row of rows) {
  // Existing rows are left alone so a stored example never changes under a child.
  const result = await db.execute({
    sql: `INSERT OR IGNORE INTO worked_examples
            (level, pathway, subject, topic, problem, steps_json, final_answer)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [row.level, row.pathway, row.subject, row.topic, row.problem, JSON.stringify(row.steps), row.finalAnswer],
  });
  written += result.rowsAffected;
  console.log(`${result.rowsAffected ? 'added  ' : 'kept   '} ${row.level} ${row.pathway} ${row.topic}`);
}
console.log(`Done. ${written} new rows, ${rows.length - written} already present.`);
