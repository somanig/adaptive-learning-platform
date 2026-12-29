import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';

type DraftQuestion = {
  questionId: string;
  microTopicId: string;
  difficultyLevel: number;
  purpose: string;
  format: string;
  prompt: string;
  answer: string;
  workedSolution: string;
  hintLadder: Record<string, string>;
};

const root = join(process.cwd(), 'content', 'drafts', 'question-bank');
const files: string[] = [];
function walk(directory: string): void {
  if (!existsSync(directory)) return;
  for (const entry of readdirSync(directory).sort()) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) walk(path);
    else if (path.endsWith('.json')) files.push(path);
  }
}
walk(root);

function stable(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return '{' + Object.keys(record).sort().map((key) => JSON.stringify(key) + ':' + stable(record[key])).join(',') + '}';
  }
  return JSON.stringify(value) ?? 'null';
}

const groups = new Map<string, DraftQuestion[]>();
let totalQuestions = 0;
for (const file of files) {
  const batch = JSON.parse(readFileSync(file, 'utf8')) as { questions?: DraftQuestion[] };
  for (const question of batch.questions ?? []) {
    totalQuestions += 1;
    const prompt = normalizeStudentFacingPrompt(String(question.prompt ?? ''));
    if (!prompt) continue;
    const group = groups.get(prompt) ?? [];
    group.push(question);
    groups.set(prompt, group);
  }
}

const duplicates = [...groups.entries()]
  .filter(([, questions]) => questions.length > 1)
  .sort(([a], [b]) => a.localeCompare(b));
const byTopic = new Map<string, { duplicateGroups: number; duplicateRecords: number; levelPairs: Map<string, number>; purposes: Map<string, number>; samples: Array<Record<string, unknown>> }>();
for (const [prompt, questions] of duplicates) {
  const topic = questions[0]?.microTopicId ?? 'unknown';
  const summary = byTopic.get(topic) ?? { duplicateGroups: 0, duplicateRecords: 0, levelPairs: new Map<string, number>(), purposes: new Map<string, number>(), samples: [] };
  summary.duplicateGroups += 1;
  summary.duplicateRecords += questions.length - 1;
  for (let i = 1; i < questions.length; i += 1) {
    const a = questions[0];
    const b = questions[i];
    const pair = [a.difficultyLevel, b.difficultyLevel].sort((x, y) => x - y).join('-');
    summary.levelPairs.set(pair, (summary.levelPairs.get(pair) ?? 0) + 1);
    summary.purposes.set(b.purpose, (summary.purposes.get(b.purpose) ?? 0) + 1);
  }
  if (summary.samples.length < 10) {
    summary.samples.push({
      prompt,
      records: questions.map((q) => ({
        questionId: q.questionId,
        level: q.difficultyLevel,
        purpose: q.purpose,
        format: q.format,
        answer: q.answer,
        workedSolution: q.workedSolution,
        hintLadder: q.hintLadder,
        difficulty: q.difficultyLevel,
      })),
      sameAnswer: questions.every((q) => q.answer === questions[0].answer),
      sameSolution: questions.every((q) => q.workedSolution === questions[0].workedSolution),
      sameHints: questions.every((q) => stable(q.hintLadder) === stable(questions[0].hintLadder)),
    });
  }
  byTopic.set(topic, summary);
}

const report = {
  filesChecked: files.length,
  questionsChecked: totalQuestions,
  uniqueNormalizedPrompts: groups.size,
  duplicatePromptGroups: duplicates.length,
  duplicateRecordsBeyondFirst: duplicates.reduce((sum, [, qs]) => sum + qs.length - 1, 0),
  byMicroTopic: [...byTopic.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([microTopicId, s]) => ({
    microTopicId,
    duplicateGroups: s.duplicateGroups,
    duplicateRecords: s.duplicateRecords,
    levelPairs: Object.fromEntries([...s.levelPairs].sort(([a], [b]) => a.localeCompare(b))),
    purposes: Object.fromEntries([...s.purposes].sort(([a], [b]) => a.localeCompare(b))),
    samples: s.samples,
  })),
  destructiveActionsPerformed: false,
};
console.log(JSON.stringify(report, null, 2));
