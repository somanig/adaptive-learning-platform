import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';
import { isCanonicalSourceAlias, type P6SourceBatchIdentity } from './p6LegacyAudit';

const root = join(process.cwd(), 'content', 'drafts', 'question-bank');
const pairs = [
  ['p6-algebra-simplify', 'sg-math-p6-algebra-simplify'],
  ['p6-algebra-unknown', 'sg-math-p6-algebra-unknown'],
  ['p6-percentage-change', 'sg-math-p6-percentage-change'],
  ['p6-percentage-reverse', 'sg-math-p6-percentage-reverse'],
  ['p6-ratio-basics', 'sg-math-p6-ratio-basics'],
  ['p6-ratio-relations', 'sg-math-p6-ratio-relations'],
  ['p6-ratio-sharing', 'sg-math-p6-ratio-sharing'],
  ['p6s-fraction-division', 'sg-math-p6-fraction-divide'],
] as const;

const comparedFields = [
  'questionId',
  'normalizedPrompt',
  'canonicalAnswer',
  'acceptedEquivalents',
  'options',
  'hintLadder',
  'workedSolution',
  'difficulty',
  'purpose',
] as const;

type Question = Record<string, unknown> & {
  questionId?: string;
  prompt?: string;
  answer?: string;
  evaluator?: Record<string, unknown>;
};

function collectJsonFiles(directory: string): string[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory).flatMap((entry) => {
    const full = join(directory, entry);
    return statSync(full).isDirectory()
      ? collectJsonFiles(full)
      : full.endsWith('.json') ? [full] : [];
  });
}

function stable(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return '{' + Object.keys(record).sort().map((key) => JSON.stringify(key) + ':' + stable(record[key])).join(',') + '}';
  }
  return JSON.stringify(value) ?? 'null';
}

function duplicateIds(questions: Question[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const question of questions) {
    const id = String(question.questionId ?? '');
    if (!id) continue;
    if (seen.has(id)) duplicates.add(id);
    else seen.add(id);
  }
  return [...duplicates].sort();
}

function loadQuestions(directory: string): { files: number; questions: Question[] } {
  const files = collectJsonFiles(directory);
  const questions: Question[] = [];
  for (const file of files) {
    const batch = JSON.parse(readFileSync(file, 'utf8')) as { questions?: Question[] };
    if (Array.isArray(batch.questions)) questions.push(...batch.questions);
  }
  return { files: files.length, questions };
}

function project(question: Question): Record<(typeof comparedFields)[number], unknown> {
  const evaluator = question.evaluator ?? {};
  return {
    questionId: question.questionId ?? null,
    normalizedPrompt: normalizeStudentFacingPrompt(String(question.prompt ?? '')),
    canonicalAnswer: evaluator.canonicalAnswer ?? question.answer ?? null,
    acceptedEquivalents: evaluator.acceptedEquivalentAnswers ?? evaluator.acceptedEquivalents ?? [],
    options: question.options ?? [],
    hintLadder: question.hintLadder ?? {},
    workedSolution: question.workedSolution ?? question.solutionSummary ?? null,
    difficulty: question.difficulty ?? null,
    purpose: question.purpose ?? null,
  };
}

const results = [];
let comparisonAvailable = true;
for (const [legacyId, canonicalId] of pairs) {
  const legacy = loadQuestions(join(root, legacyId));
  if (legacy.files === 0) continue;

  const duplicateLegacyIds = duplicateIds(legacy.questions);
  const canonicalPath = join(root, canonicalId);
  if (!existsSync(canonicalPath)) {
    comparisonAvailable = false;
    const sourceBatches = collectJsonFiles(join(root, legacyId)).map((file) =>
      JSON.parse(readFileSync(file, 'utf8')) as { target?: P6SourceBatchIdentity },
    );
    const batchTargets = sourceBatches.map((batch) => batch.target ?? {});
    const isCanonicalAlias = isCanonicalSourceAlias(legacyId, canonicalId, batchTargets);
    results.push({
      legacyId,
      canonicalId,
      legacyFiles: legacy.files,
      legacyQuestions: legacy.questions.length,
      canonicalFiles: 0,
      canonicalQuestions: null,
      duplicateLegacyIds,
      identical: null,
      modified: null,
      uniqueLegacy: null,
      uniqueCanonical: null,
      comparisonStatus: isCanonicalAlias ? 'canonical_source_alias' : 'canonical_missing',
      sourceFolderIsCanonicalInput: isCanonicalAlias,
      sourceDifficultyLevels: batchTargets.map((batch) => batch.internalDifficultyLevel).sort((a, b) => Number(a) - Number(b)),
      safeToArchiveLegacy: false,
      action: isCanonicalAlias
        ? 'this legacy-named folder is the sole current source mapped to the canonical topic; preserve it; no separate canonical copy exists for field-level comparison'
        : 'preserve legacy files; canonical source mapping or comparison is unavailable',
    });
    continue;
  }

  const canonical = loadQuestions(canonicalPath);
  const canonicalById = new Map<string, Question>();
  const duplicateCanonicalIds: string[] = [];
  for (const question of canonical.questions) {
    const id = String(question.questionId ?? '');
    if (canonicalById.has(id)) duplicateCanonicalIds.push(id);
    else canonicalById.set(id, question);
  }
  const legacyIds = new Set<string>();
  const uniqueLegacyIds = new Set<string>();
  let identical = 0;
  let modified = 0;
  const fieldDifferenceCounts = new Map<string, number>();
  const examples: Array<{ questionId: string; fields: string[] }> = [];
  for (const oldQuestion of legacy.questions) {
    const id = String(oldQuestion.questionId ?? '');
    legacyIds.add(id);
    const current = canonicalById.get(id);
    if (!current) {
      uniqueLegacyIds.add(id);
      continue;
    }
    const oldProjection = project(oldQuestion);
    const newProjection = project(current);
    const differences = comparedFields.filter((field) => stable(oldProjection[field]) !== stable(newProjection[field]));
    if (differences.length === 0) identical += 1;
    else {
      modified += 1;
      for (const field of differences) fieldDifferenceCounts.set(field, (fieldDifferenceCounts.get(field) ?? 0) + 1);
      if (examples.length < 25) examples.push({ questionId: id, fields: differences });
    }
  }
  const uniqueCanonicalIds = new Set(canonical.questions.map((question) => String(question.questionId ?? '')).filter((id) => id && !legacyIds.has(id)));
  const uniqueLegacy = uniqueLegacyIds.size;
  const uniqueCanonical = uniqueCanonicalIds.size;
  const safeToArchiveLegacy = uniqueLegacy === 0 && modified === 0 && duplicateLegacyIds.length === 0 && duplicateCanonicalIds.length === 0;
  results.push({
    legacyId,
    canonicalId,
    legacyFiles: legacy.files,
    legacyQuestions: legacy.questions.length,
    canonicalFiles: canonical.files,
    canonicalQuestions: canonical.questions.length,
    duplicateLegacyIds,
    identical,
    modified,
    uniqueLegacy,
    uniqueCanonical,
    duplicateCanonicalIds,
    fieldDifferenceCounts: Object.fromEntries([...fieldDifferenceCounts].sort(([a], [b]) => a.localeCompare(b))),
    modifiedExamples: examples,
    comparisonStatus: 'compared',
    safeToArchiveLegacy,
    action: safeToArchiveLegacy ? 'field-level parity verified; archive may be considered separately' : 'merge/preserve all legacy-only or modified content before any archive',
  });
}

const summary = {
  status: comparisonAvailable ? 'comparison_complete_for_present_canonical_folders' : 'comparison_incomplete_source_aliases_or_missing_folders',
  comparedFields,
  totalLegacyFiles: results.reduce((sum, item) => sum + item.legacyFiles, 0),
  totalLegacyQuestions: results.reduce((sum, item) => sum + item.legacyQuestions, 0),
  totalDuplicateLegacyIds: results.reduce((sum, item) => sum + (item.duplicateLegacyIds?.length ?? 0), 0),
  canonicalSourceAliases: results.filter((item) => item.comparisonStatus === 'canonical_source_alias').map((item) => ({ legacyFolder: item.legacyId, canonicalTopicId: item.canonicalId })),
  canonicalMissingTopics: results.filter((item) => item.comparisonStatus === 'canonical_missing').map((item) => item.canonicalId),
  fieldLevelComparisonUnavailableTopics: results.filter((item) => item.comparisonStatus !== 'compared').map((item) => item.canonicalId),
  comparisonCountsComplete: comparisonAvailable,
  identical: comparisonAvailable ? results.reduce((sum, item) => sum + (item.identical ?? 0), 0) : null,
  modified: comparisonAvailable ? results.reduce((sum, item) => sum + (item.modified ?? 0), 0) : null,
  uniqueLegacy: comparisonAvailable ? results.reduce((sum, item) => sum + (item.uniqueLegacy ?? 0), 0) : null,
  uniqueCanonical: comparisonAvailable ? results.reduce((sum, item) => sum + (item.uniqueCanonical ?? 0), 0) : null,
  safeToArchiveTopics: results.filter((item) => item.safeToArchiveLegacy).map((item) => item.legacyId),
  destructiveActionsPerformed: false,
  results,
};

console.log(JSON.stringify(summary, null, 2));
if (process.argv.includes('--strict') && !comparisonAvailable) process.exitCode = 2;
if (process.argv.includes('--strict') && results.some((item) => item.comparisonStatus === 'compared' && !item.safeToArchiveLegacy)) process.exitCode = 1;
