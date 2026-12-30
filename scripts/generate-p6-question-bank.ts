import { readP6SourceDigests, readP6ReviewManifest, p6ReviewDecision, p6PublicationFields } from './p6ContentReview';
import { isValidPurposeDistribution, selectP6RuntimeQuestions } from '../src/lib/questionBankVolumePolicy';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { CURRICULUM_OBJECTIVES } from '../server/data/curriculum';
import { MOE_SYLLABUS_TOPICS } from '../src/data/moeSyllabus2025';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../src/data/mathTopicCatalog';
import type { LearningObjective, PracticeItem } from '../src/types/domain';
import { getP6GeneratedObjectiveIdentity, getP6MathStrand, getP6VisualType, isP6QuestionBankSourcePath, P6_QUESTION_BANK_TEMPLATE_IDS } from './p6QuestionBankConfig';
import type { ConfidentialQuestionRecord, PublicQuestionRecord } from '../src/types/questionBank';
import { buildCanonicalQuestionBundle, toPublicQuestion } from '../server/lib/questionBankValidator';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';

import { makeP6Objective as makeObjective, makeP6Item as makeItem, type DraftQuestion } from '../server/services/p6DraftConversion';
type DraftBatch = { schemaVersion: string; target: { microTopicId: string; internalDifficultyLevel: number }; questions: DraftQuestion[] };

const root = join(process.cwd(), 'content', 'drafts', 'question-bank');
// Server-only runtime JSON keeps question arrays outside browser source imports.
const publicPath = join(process.cwd(), 'server', 'data', 'generatedP6QuestionBank.public.json');
const privatePath = join(process.cwd(), 'server', 'data', 'generatedP6QuestionBank.private.json');
const objectivesPath = join(process.cwd(), 'src', 'data', 'generatedP6Objectives.ts');
const taxonomy = new Map(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.map((topic) => [topic.id, topic]));
const syllabus = new Map(MOE_SYLLABUS_TOPICS.map((topic) => [topic.id, topic]));
const timestamp = '2026-12-29T00:00:00.000Z';
const purposes = ['guided_practice', 'independent_check', 'transfer', 'retention_check'] as const;
function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = join(dir, name);
    return statSync(file).isDirectory() ? filesUnder(file) : file.endsWith('.json') ? [file] : [];
  });
}
const reviewManifest = readP6ReviewManifest();
const sourceDigests = readP6SourceDigests(root);
for (const [topicId, digest] of Object.entries(sourceDigests)) {
  if (p6ReviewDecision(topicId, digest, reviewManifest) === 'blocked' &&
      (reviewManifest.technicalPreview[topicId] || reviewManifest.approvals[topicId])) {
    throw new Error('P6 source requires recorded curriculum, mathematics and hint-safety review: ' + topicId);
  }
}

const sourceFiles = filesUnder(root).filter((file) =>
  isP6QuestionBankSourcePath(relative(root, file)),
);
const batches = new Map<string, DraftBatch[]>();
for (const file of sourceFiles) {
  const batch = JSON.parse(readFileSync(file, 'utf8')) as DraftBatch;
  if (batch.schemaVersion !== 'question-authoring-draft-v1') throw new Error(`Unsupported draft schema: ${relative(root, file)}`);
  const rawTopicId = batch.target.microTopicId;
  const canonicalTopicId = taxonomy.has(rawTopicId) ? rawTopicId : `sg-math-${rawTopicId}`;
  if (!taxonomy.has(canonicalTopicId)) throw new Error(`Unknown P6 micro-topic alias ${rawTopicId}`);
  // New drafts may be validated and stored before review. They never enter the
  // runtime bank until their complete topic digest has recorded approval.
  if (p6ReviewDecision(canonicalTopicId, sourceDigests[canonicalTopicId] ?? '', reviewManifest) === 'blocked') continue;

  batch.target.microTopicId = canonicalTopicId;
  batch.questions = batch.questions.map((question) => ({ ...question, microTopicId: canonicalTopicId }));
  const list = batches.get(canonicalTopicId) ?? [];
  list.push(batch);
  batches.set(canonicalTopicId, list);
}
const objectives: LearningObjective[] = [];
const publicRecords: PublicQuestionRecord[] = [];
const privateRecords: ConfidentialQuestionRecord[] = [];
const seenIds = new Set<string>();
const seenStudentStems = new Map<string, { questionId: string; topicId: string; purpose: string }>();
let blocked = 0;
const blockedDetails: Array<{ questionId: string; issueCodes: string[]; quarantineStatus: string; requiresHumanReview: boolean }> = [];
for (const [topicId, topicBatches] of batches) {
  if (topicBatches.length !== 10) throw new Error(`P6 topic ${topicId}: expected 10 levels, found ${topicBatches.length}`);
  const authoredLevels = topicBatches.map((batch) => batch.target.internalDifficultyLevel);
  if (authoredLevels.some((level) => !Number.isInteger(level) || level < 1 || level > 10) || new Set(authoredLevels).size !== 10) {
    throw new Error(`P6 topic ${topicId}: expected exactly one source batch for each internal difficulty level 1–10`);
  }
  topicBatches.sort((a, b) => a.target.internalDifficultyLevel - b.target.internalDifficultyLevel);
  const questions = topicBatches.flatMap((batch) =>
    selectP6RuntimeQuestions(batch.questions).map((question) => ({
      ...question,
      internalDifficultyLevel: batch.target.internalDifficultyLevel,
    })),
  );
  for (const batch of topicBatches) {
    const counts = Object.fromEntries(purposes.map((purpose) => [
      purpose, batch.questions.filter((question) => question.purpose === purpose).length,
    ]));
    if (!isValidPurposeDistribution(counts) || batch.questions.length !== Object.values(counts).reduce((a, b) => a + b, 0)) {
      throw new Error(`P6 topic ${topicId} level ${batch.target.internalDifficultyLevel}: invalid purpose distribution.`);
    }
  }
  const objective = makeObjective(topicId, questions);
  objectives.push(objective);
  const publishedPurposeCounts = Object.fromEntries(purposes.map((purpose) => [purpose, 0])) as Record<(typeof purposes)[number], number>;
  for (const q of questions) {
    if (seenIds.has(q.questionId)) throw new Error(`Duplicate P6 question ID: ${q.questionId}`);
    seenIds.add(q.questionId);
    const normalizedStem = normalizeStudentFacingPrompt(q.prompt);
    const previousStem = seenStudentStems.get(normalizedStem);
    if (!normalizedStem || previousStem) {
      throw new Error(
        'Duplicate or empty learner-facing P6 stem: ' + q.questionId +
        (previousStem ? ' duplicates ' + previousStem.questionId + ' (' + previousStem.topicId + ', ' + previousStem.purpose + ') after purpose-label removal.' : '.'),
      );
    }
    seenStudentStems.set(normalizedStem, { questionId: q.questionId, topicId, purpose: q.purpose });
    const bundle = buildCanonicalQuestionBundle({
      questionId: q.questionId, objective, item: makeItem(q, objective), topicMap: syllabus,
      collidingSourceItemId: false, collisionGroupQuestionIds: [q.questionId], timestampIso: timestamp,
    });
    const eligible = bundle.validationRecord.isValid && bundle.validationRecord.evaluatorSmokePassed &&
      bundle.publicRecord.publicationStatus === 'published' && bundle.publicRecord.isActive &&
      bundle.publicRecord.quarantineStatus === 'none' && !bundle.publicRecord.requiresHumanReview;
    if (!eligible) {
      blocked += 1;
      blockedDetails.push({
        questionId: q.questionId,
        issueCodes: bundle.validationRecord.issues.map((issue) => issue.code),
        quarantineStatus: bundle.publicRecord.quarantineStatus,
        requiresHumanReview: bundle.publicRecord.requiresHumanReview,
      });
      continue;
    }
    // Preserve the authored 1–10 level in server-side runtime metadata. The student
    // delivery DTO strips this field; the UI continues to show only Basic/Medium/Expert.
    bundle.confidentialRecord.internalDifficultyLevel = q.internalDifficultyLevel;
    const publicRecord = toPublicQuestion(bundle.publicRecord);
    // Structural validation is not educator approval. Keep technical-preview content
    // explicitly inactive/unpublished until the digest-bound independent review is complete.
    const reviewDecision = p6ReviewDecision(topicId, sourceDigests[topicId] ?? '', reviewManifest);
    const publicationFields = p6PublicationFields(reviewDecision);
    if (publicationFields) Object.assign(publicRecord, publicationFields);
    // Public runtime records contain only difficulty bands/vectors; exact 1–10 is confidential server metadata.
    delete publicRecord.difficultyLevel;
    publicRecords.push(publicRecord);
    privateRecords.push(bundle.confidentialRecord);
    publishedPurposeCounts[q.purpose as (typeof purposes)[number]] += 1;
  }
  for (const purpose of purposes) {
    if (publishedPurposeCounts[purpose] < 40 || publishedPurposeCounts[purpose] > 50) throw new Error(`P6 topic ${topicId} requires 4–5 eligible ${purpose} questions at each of ten internal levels; found ${publishedPurposeCounts[purpose]}.`);
  }
}
if (objectives.length === 0 || objectives.length !== batches.size) {
  throw new Error(`P6 generation requires at least one complete topic; built ${objectives.length} from ${batches.size} topic batches.`);
}
const allBatches = [...batches.values()].flat();
const expectedQuestionCount = allBatches.reduce((sum, batch) => sum + selectP6RuntimeQuestions(batch.questions).length, 0);

if (publicRecords.length !== expectedQuestionCount) {
  throw new Error(`P6 publication gate withheld ${expectedQuestionCount - publicRecords.length} of ${expectedQuestionCount} questions; see blockedDetails in the generator report.`);
}
if (privateRecords.length !== publicRecords.length) throw new Error('P6 public/confidential record counts do not match.');
const publicIds = new Set(publicRecords.map((record) => record.questionId));
const privateIds = new Set(privateRecords.map((record) => record.questionId));
if (publicIds.size !== expectedQuestionCount || privateIds.size !== expectedQuestionCount || [...publicIds].some((id) => !privateIds.has(id))) {
  throw new Error('P6 public/confidential question IDs are not a unique one-to-one match.');
}
const internalLevelCounts = new Map<number, number>();
for (const record of privateRecords) {
  const level = record.internalDifficultyLevel;
  if (!Number.isInteger(level) || (level ?? 0) < 1 || (level ?? 0) > 10) {
    throw new Error(`P6 question ${record.questionId} is missing a valid authored internal difficulty level 1–10.`);
  }
  internalLevelCounts.set(level!, (internalLevelCounts.get(level!) ?? 0) + 1);
}
for (let level = 1; level <= 10; level += 1) {
  const expectedQuestionsPerLevel = allBatches.filter((batch) => batch.target.internalDifficultyLevel === level).reduce((sum, batch) => sum + selectP6RuntimeQuestions(batch.questions).length, 0);
  if (internalLevelCounts.get(level) !== expectedQuestionsPerLevel) {
    throw new Error(`P6 internal difficulty level ${level} must contain ${expectedQuestionsPerLevel} questions; found ${internalLevelCounts.get(level) ?? 0}.`);
  }
}
for (const purpose of purposes) {
  if (!publicRecords.some((question) => question.purpose === purpose)) throw new Error(`No eligible P6 questions for ${purpose}`);
}
mkdirSync(join(process.cwd(), 'src', 'data'), { recursive: true });
mkdirSync(join(process.cwd(), 'server', 'data'), { recursive: true });
// Only independently approved and active records enter the student-delivery artifact.
const deliverablePublicRecords = publicRecords.filter((record) =>
  record.approvalStatus === 'approved_published' &&
  record.publicationStatus === 'published' &&
  record.isActive,
);
writeFileSync(publicPath, JSON.stringify(deliverablePublicRecords));
writeFileSync(objectivesPath,
  `// AUTO-GENERATED lightweight public curriculum metadata. Do not edit by hand.\nimport type { LearningObjective } from '../types/domain';\nexport const P6_GENERATED_OBJECTIVES = JSON.parse(${JSON.stringify(JSON.stringify(objectives))}) as LearningObjective[];\n\n/** @deprecated Legacy alias; this array includes all generated P6 pathways. */\nexport const P6_STANDARD_GENERATED_OBJECTIVES = P6_GENERATED_OBJECTIVES;\n`);
writeFileSync(privatePath, JSON.stringify(privateRecords));
// This small server-only artifact is regenerated and checked in CI with the bank.
const officialTopics = SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.filter((topic) => topic.grade === 'P6' && topic.scope === 'moe_official');
const generatedTopicIds = new Set(batches.keys());
const approvedTopicIds = officialTopics.filter((topic) => generatedTopicIds.has(topic.id) &&
  sourceDigests[topic.id] && p6ReviewDecision(topic.id, sourceDigests[topic.id], reviewManifest) === 'approved'
).map((topic) => topic.id).sort();
writeFileSync(join(process.cwd(), 'server', 'data', 'generatedP6ReleaseEvidence.json'), JSON.stringify({
  schemaVersion: 1,
  expectedTopicIds: officialTopics.map((topic) => topic.id).sort(),
  generatedTopicIds: [...generatedTopicIds].sort(),
  approvedTopicIds,
  sourceDigests: Object.fromEntries(Object.entries(sourceDigests).filter(([id]) => generatedTopicIds.has(id)).sort(([a], [b]) => a.localeCompare(b))),
}, null, 2) + '\n');

console.log(JSON.stringify({
  status: 'generated', topicCount: objectives.length, sourceQuestions: seenIds.size,
  publishedQuestions: deliverablePublicRecords.length, blockedQuestions: blocked, blockedDetails,
  byPurpose: Object.fromEntries(purposes.map((purpose) => [purpose, deliverablePublicRecords.filter((q) => q.purpose === purpose).length])),
}, null, 2));
