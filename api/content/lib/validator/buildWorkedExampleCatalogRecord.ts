import type { LearningObjective } from '../../types/domain';
import type { WorkedExampleCatalogRecord } from '../../types/questionBank';
import {
  cohortKeyForLevelPathway,
  mapApprovalToPublicationStatus,
} from './identifiers';

export function buildWorkedExampleCatalogRecord(
  objective: LearningObjective,
  timestampIso: string,
): WorkedExampleCatalogRecord | null {
  if (!objective.workedExample || !objective.workedExample.problem) {
    return null;
  }
  const { publicationStatus } = mapApprovalToPublicationStatus(objective.initialReviewStatus);
  return {
    workedExampleId: `we_${objective.id}`,
    objectiveId: objective.id,
    officialTopicId: objective.officialTopicId ?? null,
    cohort: cohortKeyForLevelPathway(objective.level, objective.pathway),
    level: objective.level,
    pathway: objective.pathway,
    topic: objective.topic,
    problem: objective.workedExample.problem,
    steps: objective.workedExample.steps.map((s) => ({ ...s })),
    finalAnswer: objective.workedExample.finalAnswer,
    approvalStatus: objective.initialReviewStatus,
    publicationStatus,
    createdAt: timestampIso,
    updatedAt: timestampIso,
  };
}
