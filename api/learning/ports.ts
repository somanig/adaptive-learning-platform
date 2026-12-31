import type { LearningAttempt, LearningQuestion, ObjectiveDefinition, ObjectiveMastery, QuestionPurpose } from './types';

export interface AttemptsReader {
  listAttempts(learnerId: string, objectiveId: string): Promise<readonly LearningAttempt[]>;
}
export interface MasteryStore {
  getMastery(learnerId: string, objectiveId: string): Promise<ObjectiveMastery | null>;
  putMastery(mastery: ObjectiveMastery): Promise<void>;
}
export interface LearningCatalog {
  listObjectives(level: string, pathway: string): readonly ObjectiveDefinition[];
  getObjective(objectiveId: string): ObjectiveDefinition | undefined;
}
export interface LearningQuestionReader {
  listEligibleQuestions(query: {
    objectiveId: string; level: string; pathway: string; purpose?: QuestionPurpose;
  }): Promise<readonly LearningQuestion[]>;
  getQuestion(questionId: string): Promise<LearningQuestion | null>;
}
