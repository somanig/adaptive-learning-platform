import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../src/data/mathTopicCatalog';
import {
  p6ReviewDecision,
  readP6ReviewManifest,
  readP6SourceBatches,
  readP6SourceDigests,
} from './p6ContentReview';

/** Shape of the authoring batches behind one topic. Both shapes pass the volume policy. */
export type P6BatchShape = 'legacy_80_per_level' | 'direct_16_per_level' | 'no_source';

export type P6StaticReview = 'approved' | 'technical_preview' | 'blocked';

export interface P6TopicReadiness {
  order: number;
  topicId: string;
  title: string;
  pathway: string;
  officialTopicId: string;
  draftBatches: number;
  draftQuestions: number;
  batchShape: P6BatchShape;
  sourceDigest: string | null;
  staticReview: P6StaticReview;
}

export interface P6ReleaseReadiness {
  topics: P6TopicReadiness[];
  summary: {
    topics: number;
    topicsWithSource: number;
    draftBatches: number;
    draftQuestions: number;
    legacyBatchTopics: number;
    directBatchTopics: number;
    topicsWithoutSource: number;
    staticApproved: number;
    staticTechnicalPreview: number;
    staticBlocked: number;
  };
}

export const P6_LIVE_RELEASE_STATE =
  'Not recorded in this repository. Read the live release gate state from the deployed app with an administrator token: GET /api/release-gates.';

// The static review manifest governs the static browser bundle. Both drives read
// the same draft digests, so it is the best review signal available offline.
function batchShape(draftBatches: number, draftQuestions: number): P6BatchShape {
  if (draftBatches === 0) return 'no_source';
  const perLevel = draftQuestions / draftBatches;
  if (perLevel === 80) return 'legacy_80_per_level';
  if (perLevel >= 16 && perLevel <= 20) return 'direct_16_per_level';
  throw new Error(`Unexpected draft volume: ${draftQuestions} questions across ${draftBatches} batches.`);
}

function countByTopic(): Map<string, { batches: number; questions: number }> {
  const counted = new Map<string, { batches: number; questions: number }>();
  for (const batch of readP6SourceBatches()) {
    const entry = counted.get(batch.microTopicId) ?? { batches: 0, questions: 0 };
    entry.batches += 1;
    entry.questions += batch.questionCount;
    counted.set(batch.microTopicId, entry);
  }
  return counted;
}

/** Read-only view of every P6 topic in the release queue. Never creates a sign-off or a release. */
export function buildP6ReleaseReadiness(): P6ReleaseReadiness {
  const manifest = readP6ReviewManifest();
  const digests = readP6SourceDigests();
  const counted = countByTopic();
  const topics = SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG
    .filter((topic) => topic.grade === 'P6' && topic.scope === 'moe_official')
    .map((topic, index) => {
      const draft = counted.get(topic.id) ?? { batches: 0, questions: 0 };
      const digest = digests[topic.id] ?? null;
      return {
        order: index + 1,
        topicId: topic.id,
        title: topic.title,
        pathway: topic.pathway,
        officialTopicId: topic.officialTopicId ?? '',
        draftBatches: draft.batches,
        draftQuestions: draft.questions,
        batchShape: batchShape(draft.batches, draft.questions),
        sourceDigest: digest,
        staticReview: digest === null ? 'blocked' : p6ReviewDecision(topic.id, digest, manifest),
      };
    });

  return {
    topics,
    summary: {
      topics: topics.length,
      topicsWithSource: topics.filter((topic) => topic.sourceDigest !== null).length,
      draftBatches: topics.reduce((total, topic) => total + topic.draftBatches, 0),
      draftQuestions: topics.reduce((total, topic) => total + topic.draftQuestions, 0),
      legacyBatchTopics: topics.filter((topic) => topic.batchShape === 'legacy_80_per_level').length,
      directBatchTopics: topics.filter((topic) => topic.batchShape === 'direct_16_per_level').length,
      topicsWithoutSource: topics.filter((topic) => topic.batchShape === 'no_source').length,
      staticApproved: topics.filter((topic) => topic.staticReview === 'approved').length,
      staticTechnicalPreview: topics.filter((topic) => topic.staticReview === 'technical_preview').length,
      staticBlocked: topics.filter((topic) => topic.staticReview === 'blocked').length,
    },
  };
}
