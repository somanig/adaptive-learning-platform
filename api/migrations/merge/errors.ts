// Structured errors for the merge backfill. Messages carry no learner data.

export type MergeErrorCode =
  | 'invalid_input'
  | 'missing_schema'
  | 'unknown_role'
  | 'invalid_legacy_row'
  | 'count_mismatch';

export class MergeError extends Error {
  public constructor(
    public readonly code: MergeErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'MergeError';
  }
}

export function isMergeError(error: unknown): error is MergeError {
  return error instanceof MergeError;
}
