import type { GradeLevel, LearningObjective, Pathway } from '../types/domain';
import { PUBLIC_OBJECTIVE_CATALOG } from './curriculumCatalog';

/**
 * Sanitized client-facing curriculum metadata catalog.
 * Confidential question bank data (answers, options[].isCorrect, evaluator specs, L4 worked
 * solutions, and unpublished items) resides exclusively server-side under server/data/.
 */
import { P6_STANDARD_GENERATED_OBJECTIVES } from './generatedP6QuestionBank';

export const CURRICULUM_OBJECTIVES: LearningObjective[] = [
  ...PUBLIC_OBJECTIVE_CATALOG,
  ...P6_STANDARD_GENERATED_OBJECTIVES,
];

export const LEVEL_OPTIONS: GradeLevel[] = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];

export function pathwaysForLevel(level: GradeLevel): Pathway[] {
  if (level === 'P5' || level === 'P6') {
    return ['Standard', 'Foundation'];
  }
  return ['Core'];
}

export function getObjectivesForLearner(level: GradeLevel, pathway: Pathway): LearningObjective[] {
  return CURRICULUM_OBJECTIVES.filter((obj) => obj.level === level && obj.pathway === pathway);
}

export function getObjectiveById(id: string): LearningObjective | undefined {
  return CURRICULUM_OBJECTIVES.find((obj) => obj.id === id);
}
