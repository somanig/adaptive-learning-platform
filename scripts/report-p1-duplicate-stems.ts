import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';

type Question = {
  questionId?: string;
  prompt?: string;
  purpose?: string;
  format?: string;
  answer?: string;
  difficultyLevel?: number;
};

const root = join(process.cwd(), 'content', 'drafts', 'question-bank');
const folders = readdirSync(root).filter((name) => name.startsWith('sg-math-p1-')).sort();
const groups = new Map<string, Array<{ folder: string; file: string; question: Question }>>();
let fileCount = 0;
let questionCount = 0;

for (const folder of folders) {
  const directory = join(root, folder);
  const files = readdirSync(directory).filter((name) => name.endsWith('.json')).sort();
  for (const file of files) {
    fileCount += 1;
    const batch = JSON.parse(readFileSync(join(directory, file), 'utf8')) as { questions?: Question[] };
    for (const question of batch.questions ?? []) {
      questionCount += 1;
      const normalized = normalizeStudentFacingPrompt(String(question.prompt ?? ''));
      if (!normalized) continue;
      const list = groups.get(normalized) ?? [];
      list.push({ folder, file, question });
      groups.set(normalized, list);
    }
  }
}

const duplicateGroups = [...groups.entries()].filter(([, items]) => items.length > 1);
const duplicateRecords = duplicateGroups.reduce((sum, [, items]) => sum + items.length - 1, 0);
const byFolder = new Map<string, number>();
const byLevelPair = new Map<string, number>();
const byPurpose = new Map<string, number>();
const byFormat = new Map<string, number>();

for (const [, items] of duplicateGroups) {
  const levels = [...new Set(items.map(({ question }) => Number(question.difficultyLevel ?? 0)))].sort((a, b) => a - b);
  const purposes = [...new Set(items.map(({ question }) => String(question.purpose ?? 'unknown')))].sort();
  const formats = [...new Set(items.map(({ question }) => String(question.format ?? 'unknown')))].sort();
  for (const { folder } of items) byFolder.set(folder, (byFolder.get(folder) ?? 0) + 1);
  const pair = levels.join('->') || 'unknown';
  byLevelPair.set(pair, (byLevelPair.get(pair) ?? 0) + 1);
  for (const purpose of purposes) byPurpose.set(purpose, (byPurpose.get(purpose) ?? 0) + 1);
  for (const format of formats) byFormat.set(format, (byFormat.get(format) ?? 0) + 1);
}

const examples = duplicateGroups.slice(0, 30).map(([prompt, items]) => ({
  prompt,
  count: items.length,
  levels: [...new Set(items.map(({ question }) => question.difficultyLevel))].sort(),
  purposes: [...new Set(items.map(({ question }) => question.purpose))].sort(),
  records: items.slice(0, 6).map(({ folder, file, question }) => ({
    folder,
    file,
    questionId: question.questionId,
    difficultyLevel: question.difficultyLevel,
    purpose: question.purpose,
    format: question.format,
    answer: question.answer,
  })),
}));

console.log(JSON.stringify({
  status: 'read_only_diagnostic',
  files: fileCount,
  questions: questionCount,
  uniquePromptGroups: groups.size,
  duplicatePromptGroups: duplicateGroups.length,
  duplicateRecords: duplicateRecords,
  duplicateGroupsByFolder: Object.fromEntries([...byFolder].sort(([a], [b]) => a.localeCompare(b))),
  duplicateGroupsByLevelSet: Object.fromEntries([...byLevelPair].sort(([a], [b]) => a.localeCompare(b))),
  duplicateGroupsByPurpose: Object.fromEntries([...byPurpose].sort(([a], [b]) => a.localeCompare(b))),
  duplicateGroupsByFormat: Object.fromEntries([...byFormat].sort(([a], [b]) => a.localeCompare(b))),
  examples,
}, null, 2));
