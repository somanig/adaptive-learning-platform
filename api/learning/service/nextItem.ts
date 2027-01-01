import type {
  AdaptiveConfig,
  AdaptiveRecommendation,
  PracticeItem,
} from '../../content/types/domain';
import type { StudentDeliveredQuestion } from '../../content/types/questionBank';
import { DEFAULT_ADAPTIVE_CONFIG } from '../config';
import { LearningEngine, type NextSessionContext } from '../engine';
import type {
  AttemptsReader,
  MasteryStore,
  QuestionChooser,
} from '../ports';

export interface NextItem {
  objectiveId: string;
  objectiveTitle: string;
  question: StudentDeliveredQuestion | null;
  task: PracticeItem | null;
  reasonType: AdaptiveRecommendation['reasonType'];
  ruleId: string;
  studentHeadline: string;
  studentPurposeLabel: AdaptiveRecommendation['studentPurposeLabel'];
}

export function createLearningEngine(
  attemptsReader: AttemptsReader,
  masteryStore: MasteryStore,
  chooser: QuestionChooser,
  config: AdaptiveConfig = DEFAULT_ADAPTIVE_CONFIG,
  clock: () => Date = () => new Date(),
): LearningEngine {
  return new LearningEngine(attemptsReader, masteryStore, chooser, config, clock);
}

export async function selectNextItem(
  engine: LearningEngine,
  learnerId: string,
  context: NextSessionContext,
): Promise<AdaptiveRecommendation> {
  return engine.recommendNext(learnerId, learnerId, context);
}

export function nextItemFromRecommendation(rec: AdaptiveRecommendation): NextItem {
  return {
    objectiveId: rec.objective.id,
    objectiveTitle: rec.objective.title,
    question: rec.selectedQuestion ?? null,
    task: rec.selectedTask ?? null,
    reasonType: rec.reasonType,
    ruleId: rec.ruleId,
    studentHeadline: rec.studentHeadline,
    studentPurposeLabel: rec.studentPurposeLabel,
  };
}
