import { GuardianError } from '../guardian';
import { AppError, toErrorResponse } from '../shared';
import { jsonResponse } from './http';

export interface SafeReplyOptions {
  headers?: Readonly<Record<string, string>>;
}

// Module and platform errors become short JSON replies. Stack traces,
// database messages and other internals never reach the client.
export function safeErrorResponse(error: unknown, options: SafeReplyOptions = {}): Response {
  if (error instanceof GuardianError) {
    const status = error.status >= 400 && error.status <= 599 ? error.status : 500;
    const body = status >= 500
      ? { error: 'internal', message: 'Something went wrong. Please try again.' }
      : { error: error.code, message: error.message };
    return jsonResponse(body, status, options.headers);
  }
  const { status, body } = toErrorResponse(error);
  return jsonResponse(body, status, options.headers);
}

export function internalErrorResponse(): Response {
  return jsonResponse({ error: 'internal', message: 'Something went wrong. Please try again.' }, 500);
}

export function notFoundResponse(): Response {
  return jsonResponse({ error: 'not_found', message: 'Not found.' }, 404);
}

export function methodNotAllowedResponse(allowed: readonly string[]): Response {
  return jsonResponse(
    { error: 'method_not_allowed', message: 'Method not allowed.' },
    405,
    { Allow: allowed.join(', ') },
  );
}

export function rateLimitedResponse(retryAfterMs: number): Response {
  const seconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
  const { status, body } = toErrorResponse(new AppError('rate_limited', 'Too many requests. Please try again later.'));
  return jsonResponse(body, status, { 'Retry-After': String(seconds) });
}
