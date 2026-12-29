import { readP6SourceDigests, readP6ReviewManifest, p6ReviewDecision } from './p6ContentReview';
import { isValidPurposeDistribution } from '../src/lib/questionBankVolumePolicy';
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

type DraftQuestion = {
  questionId: string; variantFamilyId: string; purpose: PracticeItem['purpose'];
  format: PracticeItem['interactionType']; prompt: string; options: { id: string; label: string }[];
  answer: string; workedSolution: string; hintLadder: { L0: string; L1: string; L2: string; L3: string };
  evaluator: { canonicalAnswer: string; acceptedEquivalentAnswers?: string[]; unitLabel?: string };
  difficulty: PracticeItem['difficulty']; misconceptionTags?: string[]; representation?: string;
  microTopicTitle: string; microTopicId: string;
  /** Authored source level (1–10); retained only in server-side runtime metadata. */
  internalDifficultyLevel?: number;
};
type DraftBatch = { schemaVersion: string; target: { microTopicId: string; internalDifficultyLevel: number }; questions: DraftQuestion[] };

const root = join(process.cwd(), 'content', 'drafts', 'question-bank');
// Server-only runtime JSON keeps question arrays outside browser source imports.
const publicPath = join(process.cwd(), 'server', 'data', 'generatedP6QuestionBank.public.json');
const privatePath = join(process.cwd(), 'server', 'data', 'generatedP6QuestionBank.private.json');
const objectivesPath = join(process.cwd(), 'src', 'data', 'generatedP6Objectives.ts');
const purposes = ['guided_practice', 'independent_check', 'transfer', 'retention_check'] as const;
const templateIds = P6_QUESTION_BANK_TEMPLATE_IDS;
const taxonomy = new Map(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.map((topic) => [topic.id, topic]));
const syllabus = new Map(MOE_SYLLABUS_TOPICS.map((topic) => [topic.id, topic]));
const baseObjectives = new Map(CURRICULUM_OBJECTIVES.map((objective) => [objective.id, objective]));
const timestamp = '2026-12-29T00:00:00.000Z';
const workedExamples: Record<string, LearningObjective['workedExample']> = {
  'sg-math-p6-algebra-simplify': {
    problem: 'Simplify 3x + 2x − 4.',
    steps: [
      { title: 'Collect like terms', expression: '3x + 2x = 5x', explanation: 'The terms both contain x, so add their coefficients.' },
      { title: 'Keep the constant term', expression: '5x − 4', explanation: 'The constant −4 is not an x-term, so it stays separate.' },
    ],
    finalAnswer: '5x − 4',
  },
  'sg-math-p6-algebra-unknown': {
    problem: 'Find x if x + 7 = 19.',
    steps: [
      { title: 'Undo the addition', expression: 'x + 7 − 7 = 19 − 7', explanation: 'Subtract 7 from both sides to keep the equation balanced.' },
      { title: 'Simplify', expression: 'x = 12', explanation: 'The unknown is isolated.' },
    ],
    finalAnswer: 'x = 12',
  },
  'sg-math-p6-percentage-change': {
    problem: 'A quantity increases from 80 to 100. Find the percentage increase.',
    steps: [
      { title: 'Find the increase', expression: '100 − 80 = 20', explanation: 'Subtract the original amount from the new amount.' },
      { title: 'Compare with the original amount', expression: '(20 ÷ 80) × 100 = 25%', explanation: 'The original amount is the reference whole.' },
    ],
    finalAnswer: '25% increase',
  },
  'sg-math-p6-percentage-reverse': {
    problem: '30 is 25% of a quantity. Find the whole quantity.',
    steps: [
      { title: 'Write the percentage as a fraction', expression: '25% = 0.25', explanation: 'Convert the percentage to a decimal multiplier.' },
      { title: 'Find the whole', expression: '30 ÷ 0.25 = 120', explanation: 'Divide the known part by the percentage multiplier.' },
    ],
    finalAnswer: '120',
  },
  'sg-math-p6-ratio-basics': {
    problem: 'The ratio of red counters to blue counters is 2:3. What fraction of all counters are red?',
    steps: [
      { title: 'Find the total number of parts', expression: '2 + 3 = 5', explanation: 'Add the parts to find the whole ratio.' },
      { title: 'Write the part over the whole', expression: '2/5', explanation: 'The red counters are 2 of the 5 total parts.' },
    ],
    finalAnswer: '2/5',
  },
  'sg-math-p6-ratio-relations': {
    problem: 'Simplify the ratio 8:12.',
    steps: [
      { title: 'Find a common factor', expression: 'HCF(8, 12) = 4', explanation: 'Both parts can be divided by 4.' },
      { title: 'Divide both parts equally', expression: '8 ÷ 4 : 12 ÷ 4 = 2:3', explanation: 'An equivalent ratio keeps the same relationship.' },
    ],
    finalAnswer: '2:3',
  },
  'sg-math-p6-ratio-sharing': {
    problem: 'Share 30 items in the ratio 2:3.',
    steps: [
      { title: 'Find the total parts', expression: '2 + 3 = 5', explanation: 'The two groups together make 5 equal parts.' },
      { title: 'Find one part', expression: '30 ÷ 5 = 6', explanation: 'Each ratio part is worth 6 items.' },
      { title: 'Find both shares', expression: '2 × 6 = 12; 3 × 6 = 18', explanation: 'Multiply each ratio part by the value of one part.' },
    ],
    finalAnswer: '12 items and 18 items',
  },
  'sg-math-p6-fraction-divide': {
    problem: 'Calculate 1/2 ÷ 1/4.',
    steps: [
      { title: 'Keep the first fraction', expression: '1/2', explanation: 'When dividing by a fraction, keep the first fraction.' },
      { title: 'Multiply by the reciprocal', expression: '1/2 × 4/1 = 4/2', explanation: 'Turn the division into multiplication and invert the second fraction.' },
      { title: 'Simplify', expression: '4/2 = 2', explanation: 'There are two one-quarter groups in one-half.' },
    ],
    finalAnswer: '2',
  },
  'sg-math-p6-algebra-equations': {
    problem: 'Solve 4x + 7 = 31.',
    steps: [
      { title: 'Undo the addition', expression: '4x = 31 − 7 = 24', explanation: 'Subtract 7 from both sides to keep the equation balanced.' },
      { title: 'Undo the multiplication', expression: 'x = 24 ÷ 4 = 6', explanation: 'Divide both sides by 4.' },
      { title: 'Check by substitution', expression: '4 × 6 + 7 = 31', explanation: 'The left side equals the right side.' },
    ],
    finalAnswer: 'x = 6',
  },
  'sg-math-p6-average': {
    problem: 'Find the mean of 12, 15, 17 and 16.',
    steps: [
      { title: 'Find the total', expression: '12 + 15 + 17 + 16 = 60', explanation: 'Add all four data values.' },
      { title: 'Divide by the number of values', expression: '60 ÷ 4 = 15', explanation: 'There are four values in the data set.' },
    ],
    finalAnswer: '15',
  },
  'sg-math-p6f-percent': {
    problem: 'A bag costs $50. It is sold at a 10% discount. Find the sale price.',
    steps: [
      { title: 'Find the discount', expression: '10% of $50 = $5', explanation: 'One tenth of $50 is $5.' },
      { title: 'Subtract the discount', expression: '$50 − $5 = $45', explanation: 'The sale price is the original price less the discount.' },
    ],
    finalAnswer: '$45',
  },
  'sg-math-p6f-average': {
    problem: 'The average of 5 numbers is 12. Find their total.',
    steps: [
      { title: 'Identify the average and count', expression: 'Average = 12; number of values = 5', explanation: 'The mean is the total shared equally among five values.' },
      { title: 'Multiply to find the total', expression: '12 × 5 = 60', explanation: 'Total = average × number of values.' },
    ],
    finalAnswer: '60',
  },
};


function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = join(dir, name);
    return statSync(file).isDirectory() ? filesUnder(file) : file.endsWith('.json') ? [file] : [];
  });
}
function cleanPrompt(prompt: string): string {
  return prompt.replace(/^(guided practice|independent check|transfer challenge|retention recall)\s*[—-]\s*/i, '').trim();
}
function makeObjective(topicId: string, questions: DraftQuestion[]): LearningObjective {
  const topic = taxonomy.get(topicId);
  const templateId = templateIds[topicId];
  const template = templateId ? baseObjectives.get(templateId) : undefined;
  if (!topic || !template) throw new Error(`Unmapped P6 topic: ${topicId}`);
  const syllabusTopic = topic.officialTopicId ? syllabus.get(topic.officialTopicId) : undefined;
  const first = questions.find((q) => q.purpose === 'guided_practice')!;
  const focus = [...topic.learningFocus];
  const workedExample = workedExamples[topicId] ?? template.workedExample;
  const visualType = getP6VisualType(topic, template.visual.type);
  const visual = visualType === 'algebra_balance'
    ? { ...template.visual, type: visualType, defaultA: 3, defaultB: 2, defaultC: 11, labelA: 'Expression side', labelB: 'Value side', unit: 'balance' }
    : visualType === 'fraction_strips'
      ? { ...template.visual, type: visualType, defaultA: 1, defaultB: 2, defaultC: 4, labelA: 'Numerator', labelB: 'Denominator', unit: 'parts' }
      : visualType === 'ratio_scaler'
        ? { ...template.visual, type: visualType, defaultA: 2, defaultB: 3, defaultC: 5, labelA: 'First part', labelB: 'Second part', unit: 'parts' }
        : visualType === 'percent_grid'
          ? { ...template.visual, type: visualType, defaultA: 25, defaultB: 100, defaultC: 100, labelA: 'Part', labelB: 'Whole', unit: 'percent' }
          : { ...template.visual, type: visualType };
  const mathStrand = getP6MathStrand(topic);
  const identity = getP6GeneratedObjectiveIdentity(topicId, topic.pathway);
  return {
    ...template,
    id: identity.id,
    code: identity.code,
    sourceMappingNote: 'Original AI-generated practice mapped to the October 2025 Singapore MOE Primary Mathematics Syllabus; publication is gated by deterministic curriculum, evaluator, duplicate and hint-safety checks.',
    moeStrand: topic.strand,
    moeSubStrand: topic.subStrand,
    officialTopicId: topic.officialTopicId,
    officialSyllabusRef: topic.officialSyllabusRef,
    officialPdfPage: syllabusTopic?.pdfPage ?? template.officialPdfPage,
    contentOrigin: 'official_syllabus_mapped',
    scopeNote: `Original AI-generated practice for ${topic.title}; mapped to ${topic.officialSyllabusRef ?? topic.officialTopicId}. Not represented as MOE-authored questions.`,
    title: topic.title,
    level: topic.grade,
    pathway: topic.pathway,
    prerequisites: [],
    topic: topic.parentTopic,
    subtopic: topic.title,
    knowledgeComponents: focus,
    skills: focus,
    observableCompetency: focus.join('; '),
    difficultyVector: first.difficulty,
    summary: focus.join(' • '),
    conceptSteps: focus,
    visual: { ...visual, caption: `Explore ${topic.title} with this visual model before trying the questions.` },
    workedExample,
    guidedItems: [], independentItems: [], transferItem: undefined, retentionItem: undefined,
    completenessFlags: {
      hasConceptSteps: true, hasWorkedExampleSteps: true, hasVisual: true, hasMisconceptions: true,
      hasGuidedItems: true, hasIndependentItems: true, hasTransferItem: true, hasRetentionItem: true,
      hasL0ToL4Hints: true, hasEvaluatorConfigured: true,
    },
    parentHomeActivity: {
      title: `Explore ${topic.title} at home`,
      setting: 'Everyday quantities',
      steps: `Find an everyday example related to ${topic.title}. Explain the quantities, the relationship between them and how you would check the result.`,
    },
    commonMisconceptions: Array.from(new Set(questions.flatMap((q) => q.misconceptionTags ?? []))).slice(0, 12).map((code) => ({
      code, title: code.replace(/_/g, ' '), remediation: 'Revisit the worked example, identify the quantities and check the operation before trying a new question.',
    })),
    initialReviewStatus: 'approved_published',
    authorId: 'ai_generated_question_bank',
  };
}
function makeItem(q: DraftQuestion, objective: LearningObjective): PracticeItem {
  const options = q.options.map((option) => ({
    id: option.id, label: option.label, isCorrect: option.id === q.answer,
    ...(option.id === q.answer ? {} : { misconceptionCode: q.misconceptionTags?.[0] }),
    simulatedTutorNote: option.id === q.answer
      ? 'Correct. Check that your method matches the quantities in the question.'
      : 'Recheck the relationship between the quantities and the operation you chose.',
  }));
  const evaluatorType = q.format === 'single_choice' ? 'exact_choice' as const
    : q.format === 'fraction_input' ? 'deterministic_fraction' as const : 'deterministic_numeric' as const;
  const hintLadder = { ...q.hintLadder, L4: q.workedSolution };
  return {
    id: q.questionId, microTopicId: q.microTopicId, taskVersionId: `${q.questionId}_v1`,
    variantFamilyId: q.variantFamilyId, purpose: q.purpose, interactionType: q.format,
    prompt: cleanPrompt(q.prompt), contextLabel: q.representation ?? objective.subtopic,
    inputPlaceholder: q.format === 'single_choice' ? undefined : 'Enter your answer',
    unitLabel: q.evaluator.unitLabel, options,
    hints: [hintLadder.L0, hintLadder.L1, hintLadder.L2] as [string, string, string], hintLadder,
    evaluator: {
      evaluatorId: `eval_${q.questionId}`, evaluatorVersion: 'p6-generated-v1',
      evaluatorType, canonicalAnswer: q.answer,
      acceptedEquivalents: q.evaluator.acceptedEquivalentAnswers ?? [],
      unit: q.evaluator.unitLabel, requireSimplified: q.format === 'fraction_input',
      allowEquivalentForms: q.format !== 'single_choice',
    },
    difficulty: q.difficulty, slpDimensions: [...objective.slpDimensions],
    solutionSummary: q.workedSolution,
    keyTakeaway: 'Use the quantities and relationship in the question, then check that the answer is reasonable.',
    isTransferVariant: q.purpose === 'transfer',
    isRetentionVariant: q.purpose === 'retention_check',
    misconceptionHintsByCode: Object.fromEntries((q.misconceptionTags ?? []).map((code) => [code, 'Review the quantities and choose the operation that matches the relationship.'])),
  };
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
    batch.questions.map((question) => ({ ...question, internalDifficultyLevel: batch.target.internalDifficultyLevel })),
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
    // Public runtime records contain only difficulty bands/vectors; exact 1–10 is confidential server metadata.
    delete publicRecord.difficultyLevel;
    publicRecords.push(publicRecord);
    privateRecords.push(bundle.confidentialRecord);
    publishedPurposeCounts[q.purpose as (typeof purposes)[number]] += 1;
  }
  for (const purpose of purposes) {
    if (publishedPurposeCounts[purpose] === 0) throw new Error(`P6 topic ${topicId} has no eligible ${purpose} questions after validation`);
  }
}
if (objectives.length === 0 || objectives.length !== batches.size) {
  throw new Error(`P6 generation requires at least one complete topic; built ${objectives.length} from ${batches.size} topic batches.`);
}
const expectedQuestionCount = [...batches.values()].flat().reduce((sum, batch) => sum + batch.questions.length, 0);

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
  const expectedQuestionsPerLevel = [...batches.values()].flat().filter((batch) => batch.target.internalDifficultyLevel === level).reduce((sum, batch) => sum + batch.questions.length, 0);
  if (internalLevelCounts.get(level) !== expectedQuestionsPerLevel) {
    throw new Error(`P6 internal difficulty level ${level} must contain ${expectedQuestionsPerLevel} questions; found ${internalLevelCounts.get(level) ?? 0}.`);
  }
}
for (const purpose of purposes) {
  if (!publicRecords.some((question) => question.purpose === purpose)) throw new Error(`No eligible P6 questions for ${purpose}`);
}
mkdirSync(join(process.cwd(), 'src', 'data'), { recursive: true });
mkdirSync(join(process.cwd(), 'server', 'data'), { recursive: true });
writeFileSync(publicPath, JSON.stringify(publicRecords));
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
  publishedQuestions: publicRecords.length, blockedQuestions: blocked, blockedDetails,
  byPurpose: Object.fromEntries(purposes.map((purpose) => [purpose, publicRecords.filter((q) => q.purpose === purpose).length])),
}, null, 2));
