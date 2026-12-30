// Post-deploy synthetic smoke test. Read-only GET requests; no learner data and no writes.
import assert from 'node:assert/strict';

const baseUrl = process.env.CLOUDFLARE_WORKER_URL ?? 'https://adaptive-p6-pilot.gksomani.workers.dev';
const expectedCommit = process.env.DEPLOYMENT_COMMIT ?? '';
assert.match(expectedCommit, /^[0-9a-f]{40}$/, 'DEPLOYMENT_COMMIT must be the full commit SHA.');

const configResponse = await fetch(`${baseUrl}/api/config`, { headers: { 'Cache-Control': 'no-store' } });
assert.equal(configResponse.status, 200, '/api/config must respond with HTTP 200.');
assert.equal(configResponse.headers.get('cache-control'), 'no-store');
assert.equal(configResponse.headers.get('x-content-type-options'), 'nosniff');
assert.equal(configResponse.headers.get('x-frame-options'), 'DENY');
assert.equal(configResponse.headers.get('referrer-policy'), 'no-referrer');
const config = await configResponse.json();
assert.equal(config.configured, true, '/api/config must report configured: true.');
assert.equal(config.build, expectedCommit, '/api/config must report the deployed commit build identifier.');

const healthResponse = await fetch(`${baseUrl}/api/health`, { headers: { 'Cache-Control': 'no-store' } });
assert.equal(healthResponse.status, 200, '/api/health must respond with HTTP 200.');
assert.equal(healthResponse.headers.get('cache-control'), 'no-store');
assert.equal(healthResponse.headers.get('x-content-type-options'), 'nosniff');
const health = await healthResponse.json();
assert.equal(health.ok, true, '/api/health must report ok: true.');
assert.equal(health.database, 'ok', '/api/health must report database: ok.');
assert.equal(health.build, expectedCommit, '/api/health must report the deployed commit build identifier.');
assert.equal(typeof health.counters.requests, 'number');
assert.equal(typeof health.counters.errors, 'number');
assert.ok(health.counters.lastAnswerWriteAt === null || typeof health.counters.lastAnswerWriteAt === 'string');
assert.ok(health.counters.lastAnswerWriteAgeSeconds === null || typeof health.counters.lastAnswerWriteAgeSeconds === 'number');

const meResponse = await fetch(`${baseUrl}/api/me`, { headers: { 'Cache-Control': 'no-store' } });
assert.equal(meResponse.status, 401, 'Unverified /api/me requests must be rejected.');

const topicsResponse = await fetch(`${baseUrl}/api/topics`, { headers: { 'Cache-Control': 'no-store' } });
assert.equal(topicsResponse.status, 401, 'Unverified /api/topics requests must be rejected.');

console.log(JSON.stringify({
  smoke: 'passed',
  base_url: baseUrl,
  deployed_build: config.build,
  checks: ['config_configured', 'config_build_matches_commit', 'health_read_only', 'health_counters', 'security_headers', 'unverified_me_rejected', 'unverified_topics_rejected'],
}, null, 2));
