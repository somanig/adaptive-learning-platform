import { createClient } from '@libsql/client';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!url) {
  console.error('TURSO_DATABASE_URL is not set.');
  process.exit(1);
}

const partFiles = [
  'curriculum-p1.json',
  'curriculum-p2.json',
  'curriculum-p3.json',
  'curriculum-p4.json',
  'curriculum-p5-standard.json',
  'curriculum-p5-foundation.json',
  'curriculum-p6.json',
];
const rows = [];
for (const file of partFiles) {
  const partPath = join(root, 'data', file);
  const part = JSON.parse(readFileSync(partPath, 'utf8'));
  rows.push(...part);
}
const db = createClient({ url, authToken });

let inserted = 0;
let updated = 0;

for (const row of rows) {
  const existing = await db.execute({
    sql: `SELECT id FROM curriculum
          WHERE subject = ? AND level = ? AND pathway = ? AND objective_code = ?`,
    args: [row.subject, row.level, row.pathway, row.objective_code],
  });

  if (existing.rows.length > 0) {
    const id = existing.rows[0].id;
    await db.execute({
      sql: `UPDATE curriculum
            SET content_strand = ?, sub_strand = ?, topic = ?,
                objective_text = ?, notes = ?, prerequisite_id = ?
            WHERE id = ?`,
      args: [
        row.content_strand,
        row.sub_strand ?? null,
        row.topic,
        row.objective_text,
        row.notes ?? null,
        row.prerequisite_id ?? null,
        id,
      ],
    });
    updated += 1;
  } else {
    const id = `${row.subject}-${row.level}-${row.pathway}-${row.objective_code}`;
    await db.execute({
      sql: `INSERT INTO curriculum
            (id, subject, level, pathway, content_strand, sub_strand, topic,
             objective_code, objective_text, notes, prerequisite_id, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      args: [
        id,
        row.subject,
        row.level,
        row.pathway,
        row.content_strand,
        row.sub_strand ?? null,
        row.topic,
        row.objective_code,
        row.objective_text,
        row.notes ?? null,
        row.prerequisite_id ?? null,
      ],
    });
    inserted += 1;
  }
}

db.close();
console.log(`Import complete: ${inserted} inserted, ${updated} updated, ${rows.length} total.`);
