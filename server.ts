import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createServerApp } from './server/app';
import { loadServerEnv } from './server/lib/env';
import { getFirebaseAdminStatus } from './server/lib/firebaseAdmin';
import { getGeminiFoundationStatus } from './server/lib/geminiClient';
import { logEvent } from './server/lib/logger';
import { centralErrorHandler } from './server/middleware/errorHandler';

async function startServer(): Promise<void> {
  const env = loadServerEnv();
  const firebaseAdmin = getFirebaseAdminStatus(env);
  if (env.isProduction && !firebaseAdmin.configured) {
    throw new Error('Firebase Admin credentials must be configured and verified before production startup.');
  }
  const app = createServerApp({ env });

  if (!env.isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: false }));
    }
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      if (!fs.existsSync(indexPath)) {
        res.status(503).send('Application build not found. Run npm run build first.');
        return;
      }
      res.sendFile(indexPath);
    });
  }

  // Final error handler safety net for any middleware mounted after /api.
  app.use(centralErrorHandler);

  const server = app.listen(env.port, env.host, () => {
    const gemini = getGeminiFoundationStatus(env);
    logEvent('info', 'Server started', {
      host: env.host,
      port: env.port,
      nodeEnv: env.nodeEnv,
      firebaseAdminMode: firebaseAdmin.mode,
      geminiMode: gemini.mode,
      geminiModel: gemini.defaultModel,
    });
  });

  const shutdown = (signal: string) => {
    logEvent('info', 'Graceful shutdown initiated', { signal });
    server.close(() => {
      logEvent('info', 'Server closed cleanly');
      process.exit(0);
    });
    setTimeout(() => {
      logEvent('error', 'Forced shutdown after timeout');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  logEvent('error', 'Fatal server bootstrap failure', { error: err });
  process.exit(1);
});
