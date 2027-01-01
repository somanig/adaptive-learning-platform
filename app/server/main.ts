import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApp } from './app';
import { backupDatabaseFile } from './db/backup';
import { openDatabase } from './db/database';
import { applyMigrations } from './db/migrations';
import { seedDemoData } from './seed';
import { seedFeatureData } from './seedFeatures';

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, '..');
const dbPath = process.env.MEDHORA_DB_PATH ?? path.join(appRoot, 'data', 'medhora.db');

const db = openDatabase(dbPath);
const migration = applyMigrations(db, {
  dbPath,
  backup: (target) => backupDatabaseFile(target, new Date().toISOString()).path,
});
if (migration.applied.length > 0) {
  console.log(`migrations applied: ${migration.applied.join(', ')} (restore point ${migration.backupPath})`);
}

const { app, ctx } = createApp({ db });
const seeded = seedDemoData(ctx);
if (seeded.seeded) console.log('demo data seeded (synthetic only)');
const featureSeed = seedFeatureData(ctx);
if (featureSeed.seeded) console.log('demo feature data seeded (synthetic only)');

const server = http.createServer(app);

if (process.env.NODE_ENV === 'production') {
  const dist = path.join(appRoot, 'dist');
  app.use(express.static(dist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(dist, 'index.html'));
  });
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({
    configFile: path.join(appRoot, 'vite.config.ts'),
    server: { middlewareMode: true, hmr: { server } },
    appType: 'spa',
  });
  app.use(vite.middlewares);
}

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '0.0.0.0';
server.listen(port, host, () => {
  console.log(`MEDHORA app listening on http://${host}:${port}`);
});
