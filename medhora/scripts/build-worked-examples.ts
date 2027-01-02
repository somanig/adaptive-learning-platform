// Build one worked example per topic from the curriculum files, using the same
// generator the practice screen already trusts. Deterministic: each topic gets a
// fixed pseudo-random seed, so a rebuild produces the same file.
//
//   npx tsx medhora/scripts/build-worked-examples.ts --write
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateQuestion, type CurriculumRow } from '../shared/questionGenerator';

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = join(here, '..', 'data');

const PART_FILES = [
  'curriculum-p1.json',
  'curriculum-p2.json',
  'curriculum-p3.json',
  'curriculum-p4.json',
  'curriculum-p5-standard.json',
  'curriculum-p5-foundation.json',
  'curriculum-p6.json',
];

type SourceRow = {
  subject: string;
  level: number;
  pathway: string;
  topic: string;
  objective_code: string;
  objective_text: string;
};

export type WorkedExampleRecord = {
  level: number;
  pathway: string;
  subject: string;
  topic: string;
  problem: string;
  steps: string[];
  finalAnswer: string;
};

function seedFor(key: string): number {
  let hash = 2166136261;
  for (const character of key) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Swap Math.random for a fixed sequence so the generator repeats exactly. */
function withSeed<T>(seed: number, run: () => T): T {
  const original = Math.random;
  let state = seed || 1;
  Math.random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  try {
    return run();
  } finally {
    Math.random = original;
  }
}

function groupKey(row: SourceRow): string {
  return `${row.level}|${row.pathway}|${row.topic}`;
}

function buildRecords(sourceRows: SourceRow[]): WorkedExampleRecord[] {
  const byTopic = new Map<string, SourceRow>();
  for (const row of sourceRows) {
    const key = groupKey(row);
    const seen = byTopic.get(key);
    // The lowest objective code is the stable anchor for the topic.
    if (!seen || row.objective_code < seen.objective_code) byTopic.set(key, row);
  }

  const records: WorkedExampleRecord[] = [];
  for (const [key, row] of [...byTopic.entries()].sort(([left], [right]) => left.localeCompare(right))) {
    const question = withSeed(seedFor(key), () => generateQuestion(row as CurriculumRow));
    if (!question) {
      console.warn(`skip ${key}: the generator has no question for ${row.objective_code}`);
      continue;
    }
    if (question.steps.length < 2 || !question.answer.trim()) {
      console.warn(`skip ${key}: example needs at least two steps and an answer`);
      continue;
    }
    records.push({
      level: row.level,
      pathway: row.pathway,
      subject: row.subject,
      topic: row.topic,
      problem: question.text,
      steps: [...question.steps],
      finalAnswer: question.answer,
    });
  }
  return records;
}

function main() {
  const sourceRows: SourceRow[] = PART_FILES.flatMap((file) => JSON.parse(readFileSync(join(dataDir, file), 'utf8')) as SourceRow[]);
  const records = buildRecords(sourceRows);
  const topics = new Set(sourceRows.map(groupKey));
  console.log(`${records.length} worked examples built for ${topics.size} level and pathway topics`);
  if (!process.argv.includes('--write')) {
    console.log('Dry run. Add --write to update medhora/data/worked-examples.json.');
    return;
  }
  const outFile = join(dataDir, 'worked-examples.json');
  writeFileSync(outFile, `${JSON.stringify(records, null, 2)}\n`);
  console.log(`Wrote ${records.length} records to ${outFile}`);
}

main();
