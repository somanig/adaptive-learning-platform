import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import express from 'express';
import { createApiRateLimiter } from '../server/middleware/apiRateLimit';

test('API limiter separates sensitive requests, returns retry guidance and resets windows', async () => {
  let time = 0;
  const app = express();
  app.use('/api', createApiRateLimiter({ now: () => time, windowMs: 1000, generalLimit: 2, sensitiveLimit: 1, maxKeys: 4 }));
  app.all('/api/*', (_req, res) => res.json({ ok: true }));
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = 'http://127.0.0.1:' + address.port + '/api';
  try {
    assert.equal((await fetch(base + '/question-bank/evaluate', { method: 'POST' })).status, 200);
    const limited = await fetch(base + '/QUESTION-BANK/EVALUATE/', { method: 'POST' });
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get('retry-after'), '1');
    assert.equal((await fetch(base + '/example')).status, 200);
    assert.equal((await fetch(base + '/example')).status, 200);
    assert.equal((await fetch(base + '/example')).status, 429);
    assert.equal((await fetch(base + '/health')).status, 200);
    time = 1000;
    assert.equal((await fetch(base + '/question-bank/evaluate', { method: 'POST' })).status, 200);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
