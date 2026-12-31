import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO, call, signIn, startServer } from './helpers';

test('sign-in and role checks happen on the server', async (t) => {
  const server = await startServer();
  t.after(async () => server.close());

  await t.test('a wrong passcode is refused and counted as a failed sign-in', async () => {
    const result = await call(server.baseUrl, '/api/auth/sign-in', {
      method: 'POST',
      body: { username: DEMO.student[0], passcode: 'not-the-passcode' },
    });
    assert.equal(result.status, 401);
    assert.equal((result.body.error as { code: string }).code, 'unauthenticated');
    assert.equal(server.handles.monitoring.snapshot().failedSignIns, 1);
  });

  await t.test('no session gets 401 on a protected route', async () => {
    const result = await call(server.baseUrl, '/api/admin/dashboard');
    assert.equal(result.status, 401);
  });

  await t.test('a student is refused on admin and reviewer routes', async () => {
    const cookie = await signIn(server.baseUrl, ...DEMO.student);
    assert.equal((await call(server.baseUrl, '/api/admin/dashboard', { cookie })).status, 403);
    assert.equal((await call(server.baseUrl, '/api/review/queue', { cookie })).status, 403);
    assert.equal(
      (await call(server.baseUrl, '/api/admin/users', { cookie })).status,
      403,
    );
  });

  await t.test('a guardian is refused on student routes', async () => {
    const cookie = await signIn(server.baseUrl, ...DEMO.guardian);
    assert.equal((await call(server.baseUrl, '/api/student/status', { cookie })).status, 403);
    assert.equal((await call(server.baseUrl, '/api/practice/next', { cookie })).status, 403);
  });

  await t.test('a reviewer cannot use admin routes', async () => {
    const cookie = await signIn(server.baseUrl, ...DEMO.reviewer);
    assert.equal((await call(server.baseUrl, '/api/admin/users', { cookie })).status, 403);
  });

  await t.test('the session cookie is http-only and same-site lax', async () => {
    const response = await fetch(`${server.baseUrl}/api/auth/sign-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: DEMO.student[0], passcode: DEMO.student[1] }),
    });
    const cookie = response.headers.get('set-cookie') ?? '';
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
  });
});
