import { createApiRateLimiter } from './middleware/apiRateLimit';
import express, { type Express } from 'express';
import { getAllowedOrigins, loadServerEnv, type ServerEnvConfig } from './lib/env';
import {
  attachRequestId,
  centralErrorHandler,
  notFoundApiHandler,
  requestLogger,
} from './middleware/errorHandler';
import { createApiRouter, type ApiRouterOptions } from './routes/api';

export interface ServerAppOptions {
  env?: ServerEnvConfig;
  apiOptions?: ApiRouterOptions;
}

export function createServerApp(options: ServerAppOptions = {}): Express {
  const env = options.env ?? loadServerEnv();
  const allowedOrigins = getAllowedOrigins(env);
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Iframe-safe security headers (explicitly omit X-Frame-Options for AI Studio preview iframe).
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Strict origin allowlist CORS for /api routes — never emit wildcard "*".
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      if (allowedOrigins.has(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type,X-Request-Id');
        res.setHeader('Access-Control-Max-Age', '600');
      } else if (req.method === 'OPTIONS') {
        res.status(403).json({
          error: {
            code: 'CORS_ORIGIN_DENIED',
            message: 'Origin is not permitted.',
          },
        });
        return;
      }
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  });

  app.use(attachRequestId);
  app.use(requestLogger);
  if (env.isProduction) app.use('/api', createApiRateLimiter());
  app.use('/api', express.json({ limit: '64kb' }));

  app.use('/api', createApiRouter({ env, ...options.apiOptions }));

  // JSON 404 fallback strictly for unknown /api/* routes (must precede SPA fallback).
  app.use('/api', notFoundApiHandler);

  // Centralised safe error handler (never returns stack traces).
  app.use(centralErrorHandler);

  return app;
}
