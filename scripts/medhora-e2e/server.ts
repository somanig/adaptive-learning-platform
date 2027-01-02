// Local server for the MEDHORA four-role browser tests.
//
// It runs the real MEDHORA Worker (`medhora/worker/index.ts`) against a throwaway
// SQLite file, and serves the built MEDHORA screens from `medhora/dist`. Only
// sign-in is synthetic: the Worker is built with `createWorker(syntheticVerify)`,
// so a made-up token stands in for a Google sign-in. Nothing here reads the live
// Turso database, Firebase or any secret.
import { createServer, type Server } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createWorker } from '../../medhora/worker/index';
import { seedDatabase } from './seed';

// Run from the repository root, which is what the npm script and Playwright do.
const ROOT = resolve(process.cwd());
if (!existsSync(join(ROOT, 'medhora', 'migrations'))) {
  throw new Error('Run the MEDHORA e2e server from the repository root.');
}
const DIST = join(ROOT, 'medhora', 'dist');
const MIGRATIONS = join(ROOT, 'medhora', 'migrations');
const DATA_DIR = join(ROOT, '.medhora-e2e');
const PORT = Number(process.env.MEDHORA_E2E_PORT ?? 4300);

// A made-up payee, so the browser tests can walk the donation path end to end.
// It is not a live PayNow address and must never be replaced with one.
export const E2E_PAYNOW_NUMBER = process.env.MEDHORA_E2E_PAYNOW_NUMBER ?? '+6590000000';
export const E2E_PAYNOW_NAME = 'MEDHORA test payee';

const FIREBASE_WEB_CONFIG = {
  apiKey: 'synthetic-api-key',
  authDomain: 'synthetic.firebaseapp.com',
  projectId: 'synthetic-project',
  appId: '1:1:web:synthetic',
};

// A made-up token: the payload carries the uid, and nothing else is checked.
function syntheticVerify(token: string): Promise<string> {
  const parts = token.split('.');
  if (parts.length !== 3) return Promise.reject(new Error('Invalid synthetic token.'));
  const payload = JSON.parse(Buffer.from(parts[1] as string, 'base64url').toString('utf8')) as {
    sub?: string;
    email_verified?: boolean;
  };
  if (!payload.sub || payload.email_verified !== true) {
    return Promise.reject(new Error('Invalid synthetic account.'));
  }
  return Promise.resolve(payload.sub);
}

function prepareDatabase(): DatabaseSync {
  mkdirSync(DATA_DIR, { recursive: true });
  const file = join(DATA_DIR, 'medhora-e2e.db');
  rmSync(file, { force: true });
  const db = new DatabaseSync(file);
  const files = readdirSync(MIGRATIONS).filter((name) => name.endsWith('.sql')).sort();
  for (const name of files) db.exec(readFileSync(join(MIGRATIONS, name), 'utf8'));
  seedDatabase(db);
  return db;
}

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function serveStatic(pathname: string): { file: string } | null {
  const relative = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
  const candidate = normalize(join(DIST, relative));
  if (!candidate.startsWith(DIST)) return null;
  if (existsSync(candidate) && statSync(candidate).isFile()) return { file: candidate };
  // The MEDHORA screens route by path, so an unknown path is the app itself.
  const index = join(DIST, 'index.html');
  return existsSync(index) ? { file: index } : null;
}

function startServer(port: number = PORT): { server: Server; close: () => void } {
  const sqlite = prepareDatabase();
  const worker = createWorker(syntheticVerify);
  const env = {
    ENVIRONMENT: 'e2e',
    TURSO_DATABASE_URL: `file:${join(DATA_DIR, 'medhora-e2e.db')}`,
    FIREBASE_PROJECT_ID: FIREBASE_WEB_CONFIG.projectId,
    FIREBASE_WEB_CONFIG: JSON.stringify(FIREBASE_WEB_CONFIG),
    DONATIONS_LIVE: '1',
    DONATION_PAYNOW_NUMBER: E2E_PAYNOW_NUMBER,
    DONATION_PAYNOW_NAME: E2E_PAYNOW_NAME,
  };

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`);
      if (url.pathname.startsWith('/api/')) {
        const chunks: Buffer[] = [];
        for await (const chunk of request) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(request.headers)) {
          if (typeof value === 'string') headers.set(key, value);
        }
        const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : Buffer.concat(chunks);
        const webRequest = new Request(url, {
          method: request.method,
          headers,
          ...(body && body.length ? { body } : {}),
        });
        const webResponse = await worker.fetch(webRequest, env);
        response.writeHead(webResponse.status, Object.fromEntries(webResponse.headers.entries()));
        response.end(Buffer.from(await webResponse.arrayBuffer()));
        return;
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        response.writeHead(405);
        response.end();
        return;
      }
      const target = serveStatic(url.pathname);
      if (!target) {
        response.writeHead(404);
        response.end('Medhora build not found. Run the medhora build first.');
        return;
      }
      response.writeHead(200, {
        'Content-Type': CONTENT_TYPES[extname(target.file)] ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      if (request.method === 'HEAD') {
        response.end();
        return;
      }
      createReadStream(target.file).pipe(response);
    } catch (error) {
      console.error('MEDHORA e2e server error', error instanceof Error ? error.name : 'unknown');
      response.writeHead(500);
      response.end('Server error');
    }
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`MEDHORA e2e server listening on http://127.0.0.1:${port}`);
  });

  return {
    server,
    close: () => {
      server.close(() => {
        sqlite.close();
        process.exit(0);
      });
    },
  };
}

const started = startServer();
process.on('SIGTERM', started.close);
process.on('SIGINT', started.close);
