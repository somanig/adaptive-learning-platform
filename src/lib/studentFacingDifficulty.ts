import type { MathTopicGrade } from '../data/mathTopicCatalog';

/** Internal difficulty levels are never presented numerically to learners. */
export type StudentFacingDifficulty = 'Basic' | 'Medium' | 'Expert';

export function toStudentFacingDifficulty(level: number): StudentFacingDifficulty {
  if (!Number.isInteger(level) || level < 1 || level > 10) {
    throw new RangeError('DIFFICULTY_LEVEL_MUST_BE_INTEGER_1_TO_10');
  }
  if (level <= 3) return 'Basic';
  if (level <= 7) return 'Medium';
  return 'Expert';
}

/** Grade/pathway remains the curriculum placement; difficulty band is selected by the system. */
export function selectStudentFacingDifficulty(level: number, _grade?: MathTopicGrade): StudentFacingDifficulty {
  return toStudentFacingDifficulty(level);
}
