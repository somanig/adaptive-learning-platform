import { ContentRepository, type ContentStore } from '../../content';
import { summarizeLearnerPractice, type PracticeStore } from '../../practice';

// The MEDHORA student summary reply shape returned by GET /api/me/summary
// and spread into the admin student detail reply.
export interface MedhoraRecentAttempt {
  attemptId: string;
  curriculumId: string;
  topic: string;
  outcome: string;
  createdAt: string;
}

export interface MedhoraTopicAccuracy {
  topic: string;
  correct: number;
  incorrect: number;
  accuracy: number | null;
}

export interface MedhoraSummary {
  attempts: number;
  correct: number;
  incorrect: number;
  topicsPractised: number;
  activityDaysLast7: number;
  lastActive: string | null;
  points: number;
  streakDays: number;
  activityDatesLast7: string[];
  recentAttempts: MedhoraRecentAttempt[];
  accuracyByTopic: MedhoraTopicAccuracy[];
}

// Builds the MEDHORA summary from the practice module public summary and maps
// objective ids to topic titles through the content module. An unknown
// objective id stays as the topic, as the MEDHORA fallback does.
export async function readMedhoraSummary(
  practiceStore: PracticeStore,
  contentStore: ContentStore,
  learnerId: string,
  now: Date,
): Promise<MedhoraSummary> {
  const summary = await summarizeLearnerPractice(practiceStore, learnerId, now);
  const content = new ContentRepository(contentStore);
  const topicFor = (objectiveId: string): string => content.getObjective(objectiveId)?.title ?? objectiveId;
  return {
    attempts: summary.attemptsCount,
    correct: summary.correctCount,
    incorrect: summary.incorrectCount,
    topicsPractised: summary.topicsPractised,
    activityDaysLast7: summary.activityDaysLast7,
    lastActive: summary.lastActiveAt,
    points: summary.points,
    streakDays: summary.streakDays,
    activityDatesLast7: [...summary.activityDatesLast7],
    recentAttempts: summary.recentAttempts.map((attempt) => ({
      attemptId: attempt.attemptId,
      curriculumId: attempt.objectiveId,
      topic: topicFor(attempt.objectiveId),
      outcome: attempt.outcome,
      createdAt: attempt.createdAt,
    })),
    accuracyByTopic: summary.accuracyByTopic.map((topic) => ({
      topic: topicFor(topic.objectiveId),
      correct: topic.correct,
      incorrect: topic.incorrect,
      accuracy: topic.accuracy,
    })),
  };
}
