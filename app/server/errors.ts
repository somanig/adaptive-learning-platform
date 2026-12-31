export type ErrorCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'invalid_input'
  | 'conflict'
  | 'rate_limited'
  | 'consent_required'
  | 'flag_off'
  | 'internal';

export class ApiError extends Error {
  public constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function unauthenticated(): ApiError {
  return new ApiError(401, 'unauthenticated', 'Please sign in to continue.');
}

export function forbidden(): ApiError {
  return new ApiError(403, 'forbidden', 'You do not have access to that.');
}

export function notFound(): ApiError {
  return new ApiError(404, 'not_found', 'We could not find that.');
}

export function invalidInput(message = 'Please check what you entered.'): ApiError {
  return new ApiError(400, 'invalid_input', message);
}

export function conflict(message: string, code: ErrorCode = 'conflict'): ApiError {
  return new ApiError(409, code, message);
}

export function rateLimited(): ApiError {
  return new ApiError(429, 'rate_limited', 'Too many tries. Please wait a moment and try again.');
}

/** The only error shape the browser sees. No internals, no other people's data. */
export interface ErrorBody {
  error: { code: ErrorCode; message: string };
}

export function errorBody(error: unknown): ErrorBody {
  if (error instanceof ApiError) {
    return { error: { code: error.code, message: error.message } };
  }
  return { error: { code: 'internal', message: 'Something went wrong. Please try again.' } };
}

export function statusOf(error: unknown): number {
  return error instanceof ApiError ? error.status : 500;
}
