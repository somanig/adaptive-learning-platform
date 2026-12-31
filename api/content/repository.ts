import type { LearningObjective } from './types/domain';
import type { PublicQuestionRecord } from './types/questionBank';
import { CURRICULUM_OBJECTIVES, getObjectiveById, getObjectivesForLearner, pathwaysForLevel } from './data/curriculum';
import { getStaticFallbackPublicRecords, isQuestionEligibleForStudentDelivery } from './lib/questionBankPolicy';
import type { ContentItem, ContentStore } from './ports';

export interface ContentQuestionLookup {
  item: ContentItem | null;
  source: 'store' | 'static_fallback' | 'not_found';
}

export class ContentRepository {
  public constructor(private readonly store: ContentStore) {}

  public getCurriculum(): readonly LearningObjective[] {
    return CURRICULUM_OBJECTIVES;
  }

  public getObjective(id: string): LearningObjective | undefined {
    return getObjectiveById(id);
  }

  public getObjectivesForLearner(level: LearningObjective['level'], pathway: LearningObjective['pathway']): LearningObjective[] {
    return getObjectivesForLearner(level, pathway);
  }

  public getPathways(level: LearningObjective['level']): LearningObjective['pathway'][] {
    return pathwaysForLevel(level);
  }

  public async getItem(id: string): Promise<ContentQuestionLookup> {
    const item = await this.store.getItem(id);
    if (item) return { item, source: 'store' };
    return { item: null, source: 'not_found' };
  }

  public async listItems(objectiveId?: string): Promise<ContentItem[]> {
    return this.store.listItems(objectiveId);
  }

  public findStaticQuestion(id: string, allowUnpublished = false): PublicQuestionRecord | null {
    const record = getStaticFallbackPublicRecords().find((question) => question.questionId === id);
    if (!record) return null;
    return allowUnpublished || isQuestionEligibleForStudentDelivery(record) ? record : null;
  }
}
