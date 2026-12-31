import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import type { Ctx } from './audit';
import { registerTemplates } from './content';
import type { Database } from './db/database';
import { errorBody, statusOf } from './errors';
import { Monitoring } from './monitoring';
import { RateLimiter } from './rateLimit';
import { registerRoutes } from './routes';
import { TEMPLATES } from './templates';

export interface AppOptions {
  db: Database;
  clock?: () => Date;
}

export interface AppHandles {
  app: Express;
  ctx: Ctx;
  limiter: RateLimiter;
  monitoring: Monitoring;
}

export function createApp(options: AppOptions): AppHandles {
  registerTemplates(TEMPLATES);
  const ctx: Ctx = { db: options.db, clock: options.clock ?? ((): Date => new Date()) };
  const limiter = new RateLimiter();
  const monitoring = new Monitoring();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(express.json({ limit: '64kb' }));

  registerRoutes(app, ctx, limiter, monitoring);

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = statusOf(error);
    const body = errorBody(error);
    if (status >= 500) {
      // Logged as a count only; the message never carries learner data.
      console.error('request failed', body.error.code);
    }
    res.status(status).json(body);
  });

  return { app, ctx, limiter, monitoring };
}
