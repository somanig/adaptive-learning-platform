import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';

const ROOT = join(process.cwd(), 'content', 'drafts', 'question-bank');
const REPORT_PATH = join(process.cwd(), 'content', 'reports', 'p1-duplicate-stem-repair-audit.json');

const SINGULAR: Record<string, string> = {
  objects: 'object', counters: 'counter', items: 'item', tokens: 'token', blocks: 'block',
  cards: 'card', pencils: 'pencil', shells: 'shell', stickers: 'sticker', beads: 'bead',
  marbles: 'marble', buttons: 'button', cubes: 'cube', books: 'book', flowers: 'flower',
  balls: 'ball', crayons: 'crayon', tiles: 'tile', groups: 'group', rows: 'row',
  packs: 'pack', bags: 'bag', trays: 'tray', boxes: 'box', notes: 'note', coins: 'coin',
  children: 'child', tables: 'table', strings: 'string', bays: 'bay', bundles: 'bundle',
  sets: 'set', teams: 'team', players: 'player', baskets: 'basket', packets: 'packet',
  toys: 'toy', cars: 'car',
};

function counted(value: string, singular: string): string {
  return value + ' ' + (Number(value) === 1 ? singular : singular + 's');
}

export function fixP1PromptGrammar(prompt: string): string {
  let fixed = prompt;

  fixed = fixed.replace(/\b(Two trays contain|Two collections contain|Two groups have) (\d+) and 1 (tokens|items)\b/gi,
    (_match, prefix: string, first: string, plural: string) => {
      const singular = SINGULAR[plural.toLowerCase()];
      return prefix + ' ' + counted(first, singular) + ' and 1 ' + singular;
    });

  fixed = fixed.replace(/\b(Three groups have|A class collects) (\d+), (\d+) and (\d+) (items|cards)\b/gi,
    (_match, prefix: string, first: string, second: string, third: string, plural: string) => {
      const singular = SINGULAR[plural.toLowerCase()];
      return prefix + ' ' + counted(first, singular) + ', ' + counted(second, singular) + ' and ' + counted(third, singular);
    });

  fixed = fixed.replace(/\b1 (objects|counters|items|tokens|blocks|cards|pencils|shells|stickers|beads|marbles|buttons|cubes|books|flowers|balls|crayons|tiles|groups|rows|packs|bags|trays|boxes|notes|coins|children|tables|strings|bays|bundles|sets|teams|players|baskets|packets|toys|cars)\b/gi,
    (_match, plural: string) => '1 ' + SINGULAR[plural.toLowerCase()]);

  fixed = fixed.replace(/\bThere are 1 ([a-z]+)\b/gi, 'There is 1 $1');
  fixed = fixed.replace(/\b1 ([a-z]+) are joined\b/gi, '1 $1 is joined');
  fixed = fixed.replace(/\b1 ([a-z]+) remain\b/gi, '1 $1 remains');
  fixed = fixed.replace(/\bAnother 1 ([a-z]+) join\b/gi, 'Another 1 $1 joins');

  return fixed;
}

function collectJsonFiles(directory: string): string[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory).flatMap((entry) => {
    const full = join(directory, entry);
    return statSync(full).isDirectory()
      ? collectJsonFiles(full)
      : full.endsWith('.json') ? [full] : [];
  });
}

type AuditRecord = {
  sourceFile: string;
  before: { questionId: string };
  after: { questionId: string; prompt: string; normalizedPrompt: string };
};

type Batch = { questions: Array<Record<string, unknown>> };

export function repairP1AuditGrammar(apply: boolean): {
  status: string;
  recordsScanned: number;
  promptsCorrected: number;
  filesChanged: number;
  writesPerformed: boolean;
} {
  if (!existsSync(REPORT_PATH)) throw new Error('P1 repair audit report is missing.');
  const report = JSON.parse(readFileSync(REPORT_PATH, 'utf8')) as {
    records: AuditRecord[];
    summary: Record<string, unknown>;
  };
  if (!Array.isArray(report.records) || report.records.length !== 2787) {
    throw new Error('Unexpected P1 repair audit record count; expected 2,787.');
  }

  const byFile = new Map<string, AuditRecord[]>();
  for (const record of report.records) {
    const entries = byFile.get(record.sourceFile) ?? [];
    entries.push(record);
    byFile.set(record.sourceFile, entries);
  }

  const batches = new Map<string, Batch>();
  const changedFiles: string[] = [];
  let promptsCorrected = 0;

  for (const [relativePath, records] of byFile) {
    const file = join(process.cwd(), relativePath);
    const batch = JSON.parse(readFileSync(file, 'utf8')) as Batch;
    const questions = new Map(batch.questions.map((question) => [String(question.questionId), question]));
    let fileChanged = false;

    for (const record of records) {
      const question = questions.get(record.after.questionId);
      if (!question) throw new Error('Question missing from repair file: ' + record.after.questionId);
      const currentPrompt = String(question.prompt ?? '');
      if (currentPrompt !== record.after.prompt) {
        throw new Error('Question prompt differs from its audit record: ' + record.after.questionId);
      }
      const corrected = fixP1PromptGrammar(currentPrompt);
      if (corrected !== currentPrompt) {
        question.prompt = corrected;
        record.after.prompt = corrected;
        record.after.normalizedPrompt = normalizeStudentFacingPrompt(corrected);
        promptsCorrected += 1;
        fileChanged = true;
      }
    }

    if (fileChanged) changedFiles.push(relativePath);
    batches.set(relativePath, batch);
  }

  const p1Files = collectJsonFiles(ROOT).filter((file) =>
    /^sg-math-p1-/i.test(relative(ROOT, file).replace(/\\/g, '/')),
  );
  const seen = new Set<string>();
  for (const file of p1Files) {
    const relativePath = relative(process.cwd(), file).replace(/\\/g, '/');
    const batch = batches.get(relativePath)
      ?? (JSON.parse(readFileSync(file, 'utf8')) as Batch);
    for (const question of batch.questions) {
      const normalized = normalizeStudentFacingPrompt(String(question.prompt ?? ''));
      if (!normalized || seen.has(normalized)) {
        throw new Error('P1 prompt uniqueness failed after grammar correction: ' + String(question.questionId));
      }
      seen.add(normalized);
    }
  }

  if (promptsCorrected > 0) {
    report.summary.grammarPromptsCorrected = promptsCorrected;
    report.summary.grammarFilesChanged = changedFiles.length;
  }

  if (apply && promptsCorrected > 0) {
    for (const relativePath of changedFiles) {
      const file = join(process.cwd(), relativePath);
      const batch = batches.get(relativePath);
      if (batch) writeFileSync(file, JSON.stringify(batch, null, 2) + '\n');
    }
    writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + '\n');
  }

  return {
    status: apply ? 'GRAMMAR_REPAIRED' : 'DRY_RUN',
    recordsScanned: report.records.length,
    promptsCorrected,
    filesChanged: changedFiles.length,
    writesPerformed: apply && promptsCorrected > 0,
  };
}

if (process.argv[1]?.endsWith('fix-p1-duplicate-repair-grammar.ts')) {
  if (process.argv.includes('--apply')) {
    console.log(JSON.stringify(repairP1AuditGrammar(true), null, 2));
  } else if (process.argv.includes('--dry-run')) {
    console.log(JSON.stringify(repairP1AuditGrammar(false), null, 2));
  } else {
    throw new Error('Use --dry-run or --apply.');
  }
}
