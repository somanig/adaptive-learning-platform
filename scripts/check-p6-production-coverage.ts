import { readP6SourceDigests, readP6ReviewManifest, p6ReviewDecision } from './p6ContentReview';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../src/data/mathTopicCatalog';
import { isValidPurposeDistribution, P6_QUESTION_PURPOSES } from '../src/lib/questionBankVolumePolicy';
import type { PublicQuestionRecord, ConfidentialQuestionRecord } from '../src/types/questionBank';

const topics = SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.filter((topic) => topic.grade === 'P6' && topic.scope === 'moe_official');
const readRecords = <T>(name: string): T[] =>
  JSON.parse(readFileSync(join(process.cwd(), 'server', 'data', name), 'utf8')) as T[];
const publicRecords = readRecords<PublicQuestionRecord>('generatedP6QuestionBank.public.json');
const privateRecords = readRecords<ConfidentialQuestionRecord>('generatedP6QuestionBank.private.json');
const privateById = new Map(privateRecords.map((record) => [record.questionId, record]));
const failures: string[] = [];
const reviewManifest = readP6ReviewManifest();
const sourceDigests = readP6SourceDigests();
for (const topic of topics) {
  const digest = sourceDigests[topic.id];
  if (!digest || p6ReviewDecision(topic.id, digest, reviewManifest) !== 'approved') {
    failures.push('Independent content review missing or outdated: ' + topic.id);
  }
}

const seen = new Set<string>();
const cells = new Map<string, Record<string, number>>();
const topicById = new Map(topics.map((topic) => [topic.id, topic]));
if (privateById.size !== privateRecords.length) failures.push('Duplicate private question IDs');
for (const record of publicRecords) {
  if (seen.has(record.questionId)) failures.push('Duplicate public ID: ' + record.questionId);
  seen.add(record.questionId);
  const privateRecord = privateById.get(record.questionId);
  const topic = topicById.get(record.microTopicId ?? '');
  if (!privateRecord || !topic || topic.pathway !== record.pathway || topic.officialTopicId !== record.officialTopicId) {
    failures.push('Invalid topic or record pairing: ' + record.questionId);
    continue;
  }
  const level = privateRecord.internalDifficultyLevel;
  if (!Number.isInteger(level) || !level || level < 1 || level > 10 ||
      record.publicationStatus !== 'published' || !record.isActive ||
      record.quarantineStatus !== 'none' || record.requiresHumanReview) {
    failures.push('Ineligible record: ' + record.questionId);
    continue;
  }
  const key = topic.id + ':' + level;
  const counts = cells.get(key) ?? {};
  counts[record.purpose] = (counts[record.purpose] ?? 0) + 1;
  cells.set(key, counts);
}
if (privateRecords.some((record) => !seen.has(record.questionId))) failures.push('Orphan private records');
const coverage = topics.map((topic) => ({
  topicId: topic.id, pathway: topic.pathway,
  levels: Array.from({ length: 10 }, (_, index) => {
    const level = index + 1;
    const counts = cells.get(topic.id + ':' + level) ?? {};
    if (!isValidPurposeDistribution(counts)) failures.push('Incomplete distribution: ' + topic.id + ' level ' + level);
    return { level, purposes: Object.fromEntries(P6_QUESTION_PURPOSES.map((purpose) => [purpose, counts[purpose] ?? 0])) };
  }),
}));
console.log(JSON.stringify({ decision: failures.length ? 'NO_GO' : 'COVERAGE_PASS', topicCount: topics.length, publicCount: publicRecords.length, failures, coverage }, null, 2));
// Coverage is necessary, but independent content and staging gates still apply.
if (failures.length) process.exitCode = 1;
