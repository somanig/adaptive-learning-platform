import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';

type DraftQuestion = {
  questionId: string;
  prompt: string;
  answer?: string;
  purpose?: string;
  difficultyLevel?: number;
  workedSolution?: string;
  difficulty?: Record<string, number>;
};

const root = join(process.cwd(), 'content', 'drafts', 'question-bank');
const files: string[] = [];
function walk(directory: string): void {
  for (const entry of readdirSync(directory)) {
    const fullPath = join(directory, entry);
    if (statSync(fullPath).isDirectory()) walk(fullPath);
    else if (fullPath.endsWith('.json')) files.push(fullPath);
  }
}
walk(root);
files.sort();

const groups = new Map<string, Array<{
  file: string;
  folder: string;
  question: DraftQuestion;
}>>();
let totalQuestions = 0;
for (const file of files) {
  const batch = JSON.parse(readFileSync(file, 'utf8')) as { questions?: DraftQuestion[] };
  const folder = relative(root, file).split(/[\\/]/)[0] ?? 'unknown';
  for (const question of batch.questions ?? []) {
    totalQuestions += 1;
    const key = normalizeStudentFacingPrompt(question.prompt);
    if (!key) continue;
    const group = groups.get(key) ?? [];
    group.push({ file: relative(process.cwd(), file), folder, question });
    groups.set(key, group);
  }
}

const duplicates = [...groups.entries()].filter(([, entries]) => entries.length > 1);
const byFolder = new Map<string, {
  duplicateRecords: number;
  duplicateGroups: number;
  levels: Set<number>;
  examples: Array<{ prompt: string; entries: Array<{ file: string; questionId: string; answer?: string; purpose?: string; difficultyLevel?: number; workedSolution?: string }> }>;
}>();
for (const [prompt, entries] of duplicates) {
  const folderNames = new Set(entries.map((entry) => entry.folder));
  for (const folder of folderNames) {
    const current = byFolder.get(folder) ?? {
      duplicateRecords: 0,
      duplicateGroups: 0,
      levels: new Set<number>(),
      examples: [],
    };
    const folderEntries = entries.filter((entry) => entry.folder === folder);
    current.duplicateRecords += Math.max(0, folderEntries.length - 1);
    current.duplicateGroups += 1;
    for (const entry of folderEntries) if (entry.question.difficultyLevel) current.levels.add(entry.question.difficultyLevel);
    if (current.examples.length < 5) {
      current.examples.push({
        prompt,
        entries: folderEntries.slice(0, 8).map((entry) => ({
          file: entry.file,
          questionId: entry.question.questionId,
          answer: entry.question.answer,
          purpose: entry.question.purpose,
          difficultyLevel: entry.question.difficultyLevel,
          workedSolution: entry.question.workedSolution,
        })),
      });
    }
    byFolder.set(folder, current);
  }
}
const folderReport = [...byFolder.entries()].map(([folder, value]) => ({
  folder,
  duplicateRecords: value.duplicateRecords,
  duplicateGroups: value.duplicateGroups,
  affectedLevels: [...value.levels].sort((a, b) => a - b),
  examples: value.examples,
})).sort((a, b) => b.duplicateRecords - a.duplicateRecords);

console.log(JSON.stringify({
  readOnly: true,
  filesChecked: files.length,
  questionsChecked: totalQuestions,
  duplicatePromptGroups: duplicates.length,
  duplicateQuestionRecords: duplicates.reduce((sum, [, entries]) => sum + entries.length - 1, 0),
  foldersWithDuplicates: folderReport.length,
  folders: folderReport,
}, null, 2));
