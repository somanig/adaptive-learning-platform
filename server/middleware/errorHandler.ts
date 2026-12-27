import type { NextFunction, Request, Response } from 'express';
import { generateRequestId, logEvent } from '../lib/logger';

export interface RequestWithMeta extends Request {
  requestId?: string;
}

export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly exposeMessage: string;

  constructor(statusCode: number, code: string, exposeMessage: string, internalMessage?: string) {
    super(internalMessage ?? exposeMessage);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.exposeMessage = exposeMessage;
  }
}

export function attachRequestId(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.headers['x-request-id'];
  const sanitizedIncoming =
    typeof incoming === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(incoming.trim())
      ? incoming.trim()
      : null;
  const requestId = sanitizedIncoming ?? generateRequestId();
  (req as RequestWithMeta).requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  if (!req.path.startsWith('/api')) {
    next();
    return;
  }
  const started = Date.now();
  res.on('finish', () => {
    logEvent('info', 'API request completed', {
      requestId: (req as RequestWithMeta).requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - started,
    });
  });
  next();
}

export function notFoundApiHandler(req: Request, res: Response): void {
  const requestId = (req as RequestWithMeta).requestId ?? generateRequestId();
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `API route not found: ${req.method} ${req.path}`,
      requestId,
    },
  });
}

export function centralErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  const requestId = (req as RequestWithMeta).requestId ?? generateRequestId();

  if (err instanceof ApiError) {
    if (err.statusCode >= 500) {
      logEvent('error', 'Server API error', {
        requestId,
        code: err.code,
        statusCode: err.statusCode,
        path: req.path,
        error: err,
      });
    }
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.exposeMessage,
        requestId,
      },
    });
    return;
  }

  // Handle malformed JSON bodies from express.json() cleanly
  if (
    err instanceof SyntaxError &&
    typeof (err as { status?: number }).status === 'number' &&
    (err as { status?: number }).status === 400
  ) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body must be valid JSON.',
        requestId,
      },
    });
    return;
  }

  // Handle oversized request bodies from express.json()
  if ((err as { type?: string })?.type === 'entity.too.large') {
    res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request body exceeds the maximum allowed size.',
        requestId,
      },
    });
    return;
  }

  logEvent('error', 'Unhandled server error', {
    requestId,
    path: req.path,
    method: req.method,
    error: err,
  });

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected server error occurred.',
      requestId,
    },
  });
}
