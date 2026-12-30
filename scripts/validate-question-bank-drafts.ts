import { isValidPurposeDistribution } from '../src/lib/questionBankVolumePolicy';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { PUBLIC_STUDENT_SAFE_QUESTIONS } from '../src/data/curriculumCatalog';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../src/data/mathTopicCatalog';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';

const ROOT = join(process.cwd(), 'content', 'drafts', 'question-bank');
const PURPOSES = ['guided_practice', 'independent_check', 'transfer', 'retention_check'] as const;
const TARGET_PER_PURPOSE = 20;
const DIFFICULTY_AXES = ['numberComplexity', 'steps', 'abstraction', 'representation', 'contextFamiliarity', 'reasoningDemand', 'languageLoad', 'scaffolding', 'transferDemand'] as const;
const publishedIds = new Set(PUBLIC_STUDENT_SAFE_QUESTIONS.map((question) => question.questionId));
const taxonomy = new Map<string, (typeof SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG)[number]>();
for (const topic of SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG) {
  taxonomy.set(topic.id, topic);
  taxonomy.set(topic.id.replace(/^sg-math-/, ''), topic);
}
const seenIds = new Set<string>();
const seenPrompts = new Map<string, { file: string; questionId: string }>();
const duplicatePromptIssues: string[] = [];
let filesChecked = 0;
let questionsChecked = 0;

function collectJsonFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const fullPath = join(directory, entry);
    return statSync(fullPath).isDirectory()
      ? collectJsonFiles(fullPath)
      : fullPath.endsWith('.json') ? [fullPath] : [];
  });
}

function fail(file: string, message: string): never {
  throw new Error(`QUESTION_DRAFT_VALIDATION_FAILED [${relative(process.cwd(), file)}]: ${message}`);
}

if (!statSync(ROOT).isDirectory()) {
  throw new Error(`Question draft directory not found: ${ROOT}`);
}

const requestedScope = process.argv.find((arg) => arg.startsWith('--scope='))?.slice('--scope='.length) ?? 'all';
if (!['all', 'p1', 'p5-p6'].includes(requestedScope)) {
  throw new Error(`Unsupported question-bank validation scope: ${requestedScope}`);
}
const allFiles = collectJsonFiles(ROOT);
const filesToValidate = requestedScope === 'p5-p6'
  ? allFiles.filter((file) => /^(?:p5|p6|sg-math-p5|sg-math-p6)/i.test(relative(ROOT, file).replace(/\\/g, '/')))
  : requestedScope === 'p1'
    ? allFiles.filter((file) => /^(?:p1|sg-math-p1)/i.test(relative(ROOT, file).replace(/\\/g, '/')))
    : allFiles;
console.log(`Validating ${requestedScope} question-bank scope: ${filesToValidate.length} files.`);

for (const file of filesToValidate) {
  filesChecked += 1;
  let batch: any;
  try {
    batch = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    fail(file, 'Invalid JSON.');
  }

  if (batch.schemaVersion !== 'question-authoring-draft-v1') fail(file, 'Unsupported schemaVersion.');
  if (!Array.isArray(batch.questions)) fail(file, 'questions must be an array.');
  const target = batch.target;
  if (!target || !Number.isInteger(target.internalDifficultyLevel) || target.internalDifficultyLevel < 1 || target.internalDifficultyLevel > 10) {
    fail(file, 'target.internalDifficultyLevel must be an integer from 1 to 10.');
  }
  // Accept legacy authoring keys (e.g. p6-ratio-basics) while resolving them to the
  // canonical taxonomy identifier (e.g. sg-math-p6-ratio-basics). The publication
  // converter must always write topic.id, never the legacy alias, into runtime records.
  const requestedTopicId = String(target.microTopicId);
  const topic = taxonomy.get(requestedTopicId) ?? taxonomy.get(`sg-math-${requestedTopicId}`);
  if (!topic) fail(file, `Unknown microTopicId ${String(target.microTopicId)}.`);
  if (topic.grade !== 'P6' && batch.questions.length !== PURPOSES.length * TARGET_PER_PURPOSE) {
    fail(file, `Expected ${PURPOSES.length * TARGET_PER_PURPOSE} questions; found ${batch.questions.length}.`);
  }

  const purposeCounts = Object.fromEntries(PURPOSES.map((purpose) => [purpose, 0])) as Record<(typeof PURPOSES)[number], number>;
  for (const question of batch.questions) {
    questionsChecked += 1;
    if (!PURPOSES.includes(question.purpose)) fail(file, `Unsupported purpose on ${question.questionId}.`);
    purposeCounts[question.purpose as (typeof PURPOSES)[number]] += 1;
    if (question.microTopicId !== topic.id && question.microTopicId !== requestedTopicId) fail(file, `Question ${question.questionId} has a mismatched microTopicId.`);
    if (question.difficultyLevel !== target.internalDifficultyLevel) fail(file, `Question ${question.questionId} has a mismatched difficultyLevel.`);
    if (!question.difficulty || DIFFICULTY_AXES.some((axis) => !Number.isInteger(question.difficulty[axis]) || question.difficulty[axis] < 1 || question.difficulty[axis] > 4)) {
      fail(file, `Question ${question.questionId} must have a complete nine-axis difficulty vector with values from 1 to 4.`);
    }
    if (!String(question.difficultyCalibrationNote ?? '').trim()) fail(file, `Question ${question.questionId} is missing its difficulty calibration note.`);
    const expectedBand = question.difficultyLevel <= 3 ? 'Basic' : question.difficultyLevel <= 7 ? 'Medium' : 'Expert';
    if (question.studentFacingDifficulty !== expectedBand) fail(file, `Question ${question.questionId} has an incorrect student-facing band.`);
    if (question.grade !== topic.grade || question.pathway !== topic.pathway) fail(file, `Question ${question.questionId} has a grade/pathway mismatch.`);
    if (topic.officialTopicId && question.officialTopicId !== topic.officialTopicId) fail(file, `Question ${question.questionId} has an officialTopicId mismatch.`);
    if (!question.questionId || seenIds.has(question.questionId) || publishedIds.has(question.questionId)) fail(file, `Duplicate or missing questionId: ${String(question.questionId)}.`);
    seenIds.add(question.questionId);
    const normalizedPrompt = normalizeStudentFacingPrompt(String(question.prompt ?? ''));
    const previousPrompt = seenPrompts.get(normalizedPrompt);
    if (!normalizedPrompt) {
      duplicatePromptIssues.push(relative(process.cwd(), file) + ': ' + question.questionId + ' has an empty student-facing prompt.');
    } else if (previousPrompt) {
      duplicatePromptIssues.push(relative(process.cwd(), file) + ': ' + question.questionId + ' duplicates ' + relative(process.cwd(), previousPrompt.file) + ': ' + previousPrompt.questionId + ' after removing the purpose label.');
    } else {
      seenPrompts.set(normalizedPrompt, { file, questionId: question.questionId });
    }
    if (!question.answer || !question.workedSolution || !question.format) fail(file, `Missing answer, worked solution or format on ${question.questionId}.`);
    const expectedEvaluatorType = question.format === 'single_choice' ? 'exact_choice' : question.format === 'fraction_input' ? 'deterministic_fraction' : 'deterministic_numeric';
    if (!question.evaluator || question.evaluator.type !== expectedEvaluatorType || question.evaluator.canonicalAnswer !== String(question.answer)) {
      fail(file, `Evaluator mismatch on ${question.questionId}; expected ${expectedEvaluatorType}.`);
    }
    if (question.format === 'single_choice' &&
        (!Array.isArray(question.options) || question.options.length < 2 ||
         !question.options.some((option: { id: string }) => option.id === String(question.answer)))) {
      fail(file, `Choice options do not contain the correct option for ${question.questionId}.`);
    }
    for (const hintLevel of ['L0', 'L1', 'L2', 'L3']) {
      if (typeof question.hintLadder?.[hintLevel] !== 'string' || !question.hintLadder[hintLevel].trim()) {
        fail(file, `Missing ${hintLevel} hint on ${question.questionId}.`);
      }
    }
    if (question.publicationStatus !== 'unpublished_draft' || question.requiresHumanReview !== true) {
      fail(file, `Question ${question.questionId} must remain unpublished and require human review.`);
    }
    if (question.curriculumReviewStatus !== 'pending' || question.mathematicsReviewStatus !== 'pending' || question.hintLeakReviewStatus !== 'pending') {
      fail(file, `Question ${question.questionId} has an invalid review state.`);
    }
    const answerText = String(question.answer);
    const isNumericAnswer = answerText.length > 0 && Number.isInteger(Number(answerText));
    const promptNumberTokens = String(question.prompt).split(/[^0-9]+/).filter(Boolean);
    if ((question.purpose === 'guided_practice' || question.purpose === 'transfer') &&
        isNumericAnswer &&
        !promptNumberTokens.includes(answerText)) {
      for (const hintLevel of ['L0', 'L1', 'L2', 'L3']) {
        const hintNumberTokens = question.hintLadder[hintLevel].split(/[^0-9]+/).filter(Boolean);
        if (hintNumberTokens.includes(answerText)) {
          fail(file, `Potential direct answer leak in ${hintLevel} hint for ${question.questionId}.`);
        }
      }
    }
    if ((question.purpose === 'independent_check' || question.purpose === 'retention_check') &&
        !/(unassisted|no hints before submission|do not show hints before submission)/i.test(String(question.studentHintPolicy))) {
      fail(file, `Question ${question.questionId} must start unassisted.`);
    }
  }

  if (topic.grade === 'P6') {
    if (!isValidPurposeDistribution(purposeCounts)) {
      fail(file, 'P6 batches require either 20 per purpose (legacy) or 4–5 per purpose (16–20 total).');
    }
  } else {
    for (const purpose of PURPOSES) {
      if (purposeCounts[purpose] !== TARGET_PER_PURPOSE) {
        fail(file, `Purpose ${purpose} requires exactly ${TARGET_PER_PURPOSE} questions; found ${purposeCounts[purpose]}.`);
      }
    }
  }
}

if (duplicatePromptIssues.length > 0) {
  const shown = duplicatePromptIssues.slice(0, 40);
  const remainder = duplicatePromptIssues.length - shown.length;
  throw new Error('QUESTION_DRAFT_DUPLICATE_STUDENT_STEMS: found ' + duplicatePromptIssues.length + ' duplicate or empty learner-facing prompts.\n' + shown.join('\n') + (remainder > 0 ? '\n... and ' + remainder + ' more.' : ''));
}

console.log(JSON.stringify({
  status: 'PASS',
  filesChecked,
  questionsChecked,
  nonP6QuestionsPerPurpose: TARGET_PER_PURPOSE,
  p6AcceptedQuestionsPerPurpose: [4, 5, 20],
  p6RuntimeQuestionsPerLevel: [16, 20],
  purposes: PURPOSES,
  internalDifficultyLevels: 10,
  studentFacingBands: ['Basic', 'Medium', 'Expert'],
}, null, 2));
