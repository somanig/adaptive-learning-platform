// Structured errors for the curriculum module. Messages are safe to show:
// no secrets, stack traces or learner data.

export type CurriculumErrorCode =
  | 'invalid_source'
  | 'invalid_input'
  | 'unknown_topic'
  | 'missing_topic'
  | 'unknown_objective';

export class CurriculumError extends Error {
  public constructor(
    public readonly code: CurriculumErrorCode,
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'CurriculumError';
  }
}

export function isCurriculumError(error: unknown): error is CurriculumError {
  return error instanceof CurriculumError;
}
