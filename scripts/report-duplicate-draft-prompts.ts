import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';

type DraftQuestion = {
  questionId: string;
  microTopicId?: string;
  difficultyLevel?: number;
  purpose?: string;
  prompt?: string;
  answer?: string;
  workedSolution?: string;
  hintLadder?: Record<string, string>;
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

const groups = new Map<string, DraftQuestion[]>();
let questionsChecked = 0;

for (const file of files) {
  const batch = JSON.parse(readFileSync(file, 'utf8')) as { questions?: DraftQuestion[] };
  for (const question of batch.questions ?? []) {
    questionsChecked += 1;
    const prompt = normalizeStudentFacingPrompt(String(question.prompt ?? ''));
    if (!prompt) continue;
    const group = groups.get(prompt) ?? [];
    group.push(question);
    groups.set(prompt, group);
  }
}

const duplicateGroups = [...groups.entries()]
  .filter(([, questions]) => questions.length > 1)
  .sort(([a], [b]) => a.localeCompare(b));

type TopicSummary = {
  duplicateGroups: number;
  duplicateRecords: number;
  sameAnswerGroups: number;
  sameSolutionGroups: number;
  sameHintGroups: number;
  levelPairs: Map<string, number>;
  purposes: Map<string, number>;
  examples: Array<{ prompt: string; records: Array<{ questionId: string; level: number | undefined; purpose: string | undefined }> }>;
};

const byTopic = new Map<string, TopicSummary>();
let sameAnswerGroups = 0;
let sameSolutionGroups = 0;
let sameHintGroups = 0;

for (const [prompt, records] of duplicateGroups) {
  const topicId = records[0]?.microTopicId ?? 'unknown';
  const summary = byTopic.get(topicId) ?? {
    duplicateGroups: 0,
    duplicateRecords: 0,
    sameAnswerGroups: 0,
    sameSolutionGroups: 0,
    sameHintGroups: 0,
    levelPairs: new Map<string, number>(),
    purposes: new Map<string, number>(),
    examples: [],
  };

  summary.duplicateGroups += 1;
  summary.duplicateRecords += records.length - 1;

  const sameAnswer = records.every((record) => record.answer === records[0].answer);
  const sameSolution = records.every((record) => record.workedSolution === records[0].workedSolution);
  const firstHints = JSON.stringify(records[0].hintLadder ?? {});
  const sameHints = records.every((record) => JSON.stringify(record.hintLadder ?? {}) === firstHints);

  if (sameAnswer) { summary.sameAnswerGroups += 1; sameAnswerGroups += 1; }
  if (sameSolution) { summary.sameSolutionGroups += 1; sameSolutionGroups += 1; }
  if (sameHints) { summary.sameHintGroups += 1; sameHintGroups += 1; }

  for (let i = 1; i < records.length; i += 1) {
    const firstLevel = records[0].difficultyLevel;
    const nextLevel = records[i].difficultyLevel;
    const pair = [firstLevel, nextLevel].sort((a, b) => (a ?? 0) - (b ?? 0)).join('-');
    summary.levelPairs.set(pair, (summary.levelPairs.get(pair) ?? 0) + 1);
    const purpose = records[i].purpose ?? 'missing';
    summary.purposes.set(purpose, (summary.purposes.get(purpose) ?? 0) + 1);
  }

  if (summary.examples.length < 3) {
    summary.examples.push({
      prompt,
      records: records.map((record) => ({
        questionId: record.questionId,
        level: record.difficultyLevel,
        purpose: record.purpose,
      })),
    });
  }
  byTopic.set(topicId, summary);
}

const duplicateRecordsBeyondFirst = duplicateGroups.reduce(
  (total, [, records]) => total + records.length - 1,
  0,
);

console.log(JSON.stringify({
  reportType: 'read_only_duplicate_draft_prompt_diagnostic',
  destructiveActionsPerformed: false,
  filesChecked: files.length,
  questionsChecked,
  uniqueNormalizedPrompts: groups.size,
  duplicatePromptGroups: duplicateGroups.length,
  duplicateRecordsBeyondFirst,
  groupsWithSameAnswer: sameAnswerGroups,
  groupsWithSameWorkedSolution: sameSolutionGroups,
  groupsWithSameHintLadder: sameHintGroups,
  byMicroTopic: [...byTopic.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([microTopicId, summary]) => ({
    microTopicId,
    duplicateGroups: summary.duplicateGroups,
    duplicateRecords: summary.duplicateRecords,
    sameAnswerGroups: summary.sameAnswerGroups,
    sameSolutionGroups: summary.sameSolutionGroups,
    sameHintGroups: summary.sameHintGroups,
    levelPairs: Object.fromEntries([...summary.levelPairs].sort(([a], [b]) => a.localeCompare(b))),
    purposes: Object.fromEntries([...summary.purposes].sort(([a], [b]) => a.localeCompare(b))),
    examples: summary.examples,
  })),
}, null, 2));
