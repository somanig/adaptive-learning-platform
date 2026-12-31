// Structured errors for the guardian module. Messages are safe to send to a
// client: no secrets, stack traces or other users' data.

export type GuardianErrorCode =
  | 'invalid_input'
  | 'not_found'
  | 'forbidden'
  | 'link_required'
  | 'consent_required';

export class GuardianError extends Error {
  public constructor(
    public readonly code: GuardianErrorCode,
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'GuardianError';
  }
}

export function isGuardianError(error: unknown): error is GuardianError {
  return error instanceof GuardianError;
}

export function toErrorReply(error: GuardianError): { error: string; code: GuardianErrorCode } {
  return { error: error.message, code: error.code };
}
