import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { buildP6DraftHintLadder, type P6DraftPurpose } from './p6DraftHintBuilder';

const ROOT = join(process.cwd(), 'content', 'drafts', 'question-bank');
const TOPICS = new Set([
  'sg-math-p6-algebra-equations',
  'sg-math-p6-average',
  'sg-math-p6-circle',
  'sg-math-p6-composite-angles',
  'sg-math-p6-composite-circle',
  'sg-math-p6-volume-unknown',
  'sg-math-p6f-average',
  'sg-math-p6f-decimal',
  'sg-math-p6f-frac-div',
  'sg-math-p6f-frac-divide',
  'sg-math-p6f-percent',
  'sg-math-p6f-pie',
  'sg-math-p6f-triangle-area',
  'sg-math-p6f-triangle-geometry',
  'sg-math-p6f-volume',
]);
const PURPOSES = ['guided_practice', 'independent_check', 'transfer', 'retention_check'] as const;
function collect(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? collect(path) : path.endsWith('.json') ? [path] : [];
  });
}
let filesChanged = 0;
let questionsChanged = 0;
for (const file of collect(ROOT)) {
  const batch = JSON.parse(readFileSync(file, 'utf8')) as {
    target: { microTopicId: string; internalDifficultyLevel: number };
    questions: Array<{ purpose: P6DraftPurpose; hintLadder: Record<string, string>; difficultyCalibrationNote?: string }>;
  };
  if (!TOPICS.has(batch.target.microTopicId)) continue;
  if (batch.questions.length !== 16) throw new Error(relative(process.cwd(), file) + ': expected 16 draft questions.');
  const counts = Object.fromEntries(PURPOSES.map((purpose) => [
    purpose, batch.questions.filter((question) => question.purpose === purpose).length,
  ]));
  if (PURPOSES.some((purpose) => counts[purpose] !== 4)) {
    throw new Error(relative(process.cwd(), file) + ': expected four questions for each purpose.');
  }
  for (const question of batch.questions) {
    question.hintLadder = buildP6DraftHintLadder(batch.target.microTopicId, question.purpose);
    question.difficultyCalibrationNote =
      'Uncalibrated draft tier ' + batch.target.internalDifficultyLevel +
      ' of ten. Generated numeric complexity is not evidence of learning difficulty; curriculum and assessment reviewers must verify progression against prerequisite knowledge, reasoning steps, representations and student-response evidence.';
    questionsChanged += 1;
  }
  writeFileSync(file, JSON.stringify(batch, null, 2) + '\n');
  filesChanged += 1;
}
if (filesChanged !== 150 || questionsChanged !== 2400) {
  throw new Error('Expected to repair 150 P6 draft files / 2,400 questions; changed ' + filesChanged + ' files / ' + questionsChanged + ' questions.');
}
console.log(JSON.stringify({ status: 'PASS', filesChanged, questionsChanged, reviewStatus: 'unpublished drafts; human review still required' }, null, 2));
