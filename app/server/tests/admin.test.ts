import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO, call, signIn, startServer, userIdOf, type TestServer } from './helpers';

const ADMIN_READ_ROUTES = [
  '/api/admin/users',
  '/api/admin/dashboard',
  '/api/admin/audit',
  '/api/admin/flags',
  '/api/admin/monitoring',
  '/api/admin/releases',
];

const LEARNER_LABELS = [DEMO.student[0], DEMO.studentTwo[0], 'Learner One', 'Learner Two'];

function auditCount(server: TestServer, action: string): number {
  const row = server.ctx.db.get('SELECT COUNT(*) AS total FROM audit_log WHERE action = ?', [action]);
  return row ? Number(row.total) : 0;
}

test('admin routes are role-guarded and every change is audited', async (t) => {
  const server = await startServer();
  t.after(async () => server.close());

  const admin = await signIn(server.baseUrl, ...DEMO.admin);
  const adminId = userIdOf(server, DEMO.admin[0]);
  const studentCookie = await signIn(server.baseUrl, ...DEMO.student);
  const studentUserId = userIdOf(server, DEMO.student[0]);
  const reviewer = await signIn(server.baseUrl, ...DEMO.reviewer);
  const guardian = await signIn(server.baseUrl, ...DEMO.guardian);

  await t.test('no session and every other role are refused on admin routes', async () => {
    assert.equal((await call(server.baseUrl, '/api/admin/dashboard')).status, 401);

    for (const cookie of [studentCookie, reviewer, guardian]) {
      for (const route of ADMIN_READ_ROUTES) {
        assert.equal(
          (await call(server.baseUrl, route, { cookie })).status,
          403,
          `${route} must be refused`,
        );
      }
      assert.equal(
        (
          await call(server.baseUrl, '/api/admin/flags', {
            cookie,
            method: 'POST',
            body: { name: 'tutor.enabled', enabled: true },
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await call(server.baseUrl, `/api/admin/users/${studentUserId}/role`, {
            cookie,
            method: 'POST',
            body: { role: 'reviewer' },
          })
        ).status,
        403,
      );
    }
  });

  await t.test('the dashboard and monitoring view carry no learner labels', async () => {
    const dash = await call(server.baseUrl, '/api/admin/dashboard', { cookie: admin });
    assert.equal(dash.status, 200);
    const counts = dash.body.counts as {
      usersByRole: Record<string, number>;
      questionsByStatus: Record<string, number>;
      releasedObjectives: number;
      activeConsents: number;
    };
    assert.equal(counts.usersByRole.student, 2);
    assert.equal(counts.usersByRole.admin, 1);
    assert.equal(counts.questionsByStatus.released, 4);
    assert.equal(counts.releasedObjectives, 1);
    assert.equal(counts.activeConsents, 1);

    const metrics = dash.body.monitoring as Record<string, unknown>;
    assert.deepEqual(Object.keys(metrics).sort(), [
      'blockedByConsent',
      'errorRatePct',
      'errors',
      'failedSignIns',
      'rateLimited',
      'requests',
      'slowRatePct',
      'slowRequests',
    ]);

    const monitoring = await call(server.baseUrl, '/api/admin/monitoring', { cookie: admin });
    assert.equal(monitoring.status, 200);
    const alerts = monitoring.body.alerts as Array<{ name: string; firing: boolean }>;
    assert.deepEqual(
      alerts.map((alert) => alert.name),
      ['error_rate_pct', 'slow_request_pct', 'failed_sign_ins', 'blocked_by_consent'],
    );
    assert.equal(alerts.some((alert) => alert.firing), false);

    const raw = `${JSON.stringify(dash.body)}${JSON.stringify(monitoring.body)}`;
    for (const label of LEARNER_LABELS) {
      assert.equal(raw.includes(label), false, `monitoring must not label by ${label}`);
    }
    assert.equal(raw.includes('@'), false);
  });

  await t.test('crossing a threshold marks the alert, still with no learner labels', async () => {
    for (let i = 0; i < 50; i += 1) {
      const blocked = await call(server.baseUrl, '/api/student/status', { cookie: studentCookie });
      assert.equal(blocked.status, 200, 'the child is blocked by consent, not by an error');
    }
    const monitoring = await call(server.baseUrl, '/api/admin/monitoring', { cookie: admin });
    assert.equal(monitoring.status, 200);
    const alerts = monitoring.body.alerts as Array<{ name: string; firing: boolean; value: string }>;
    const consentAlert = alerts.find((alert) => alert.name === 'blocked_by_consent');
    assert.equal(consentAlert?.firing, true);
    assert.equal(consentAlert?.value, '50');
    const raw = JSON.stringify(monitoring.body);
    for (const label of LEARNER_LABELS) {
      assert.equal(raw.includes(label), false, `an alert must not name ${label}`);
    }
  });

  await t.test('a flag change writes exactly one audit line and applies at once', async () => {
    const before = await call(server.baseUrl, '/api/admin/flags', { cookie: admin });
    assert.equal(before.status, 200);
    const flags = before.body.flags as Array<{ name: string; enabled: boolean }>;
    assert.equal(flags.find((flag) => flag.name === 'tutor.enabled'), undefined, 'no row means off');
    assert.ok(auditCount(server, 'flags.read') >= 1, 'reading the flags is audited');

    const flagAuditsBefore = auditCount(server, 'flag.enabled');
    const changed = await call(server.baseUrl, '/api/admin/flags', {
      cookie: admin,
      method: 'POST',
      body: { name: 'tutor.enabled', enabled: true },
    });
    assert.equal(changed.status, 200);
    const after = changed.body.flags as Array<{ name: string; enabled: boolean }>;
    assert.equal(after.find((flag) => flag.name === 'tutor.enabled')?.enabled, true);
    assert.equal(auditCount(server, 'flag.enabled'), flagAuditsBefore + 1, 'exactly one new line');

    const line = server.ctx.db.get(
      "SELECT actor, target FROM audit_log WHERE action = 'flag.enabled' ORDER BY at DESC, id DESC LIMIT 1",
    );
    assert.ok(line);
    assert.equal(String(line.actor), adminId);
    assert.equal(String(line.target), 'tutor.enabled');

    assert.equal(
      (
        await call(server.baseUrl, '/api/admin/flags', {
          cookie: admin,
          method: 'POST',
          body: { name: 'no.such.flag', enabled: true },
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await call(server.baseUrl, '/api/admin/flags', {
          cookie: admin,
          method: 'POST',
          body: { name: 'tutor.enabled' },
        })
      ).status,
      400,
    );

    const audit = await call(server.baseUrl, '/api/admin/audit', { cookie: admin });
    assert.equal(audit.status, 200);
    const entries = audit.body.entries as Array<Record<string, string>>;
    assert.ok(entries.length > 0);
    for (const entry of entries) {
      assert.deepEqual(Object.keys(entry).sort(), ['action', 'actor', 'at', 'target']);
    }
    const raw = JSON.stringify(entries);
    for (const label of LEARNER_LABELS) {
      assert.equal(raw.includes(label), false, `the audit view must not name ${label}`);
    }
    assert.equal(raw.includes('@'), false);
  });

  await t.test('the user list pages without secrets and a role change is audited', async () => {
    const page = await call(server.baseUrl, '/api/admin/users?limit=2', { cookie: admin });
    assert.equal(page.status, 200);
    const items = page.body.items as Array<Record<string, unknown>>;
    assert.equal(items.length, 2);
    assert.equal(typeof page.body.nextCursor, 'string');
    for (const item of items) {
      assert.deepEqual(Object.keys(item).sort(), [
        'createdAt',
        'displayName',
        'enabled',
        'id',
        'isTest',
        'role',
      ]);
    }

    const changed = await call(server.baseUrl, `/api/admin/users/${studentUserId}/role`, {
      cookie: admin,
      method: 'POST',
      body: { role: 'reviewer' },
    });
    assert.equal(changed.status, 200);
    const line = server.ctx.db.get(
      "SELECT actor FROM audit_log WHERE action = 'user.role_changed' AND target = ?",
      [studentUserId],
    );
    assert.ok(line, 'the role change is audited once');
    assert.equal(String(line.actor), adminId);
    assert.equal(
      (await call(server.baseUrl, '/api/review/queue', { cookie: studentCookie })).status,
      200,
      'the new role is live for the existing session',
    );

    assert.equal(
      (
        await call(server.baseUrl, `/api/admin/users/${adminId}/role`, {
          cookie: admin,
          method: 'POST',
          body: { role: 'student' },
        })
      ).status,
      403,
      'an admin cannot change their own access',
    );
    assert.equal(
      (
        await call(server.baseUrl, `/api/admin/users/${studentUserId}/role`, {
          cookie: admin,
          method: 'POST',
          body: { role: 'wizard' },
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await call(server.baseUrl, `/api/admin/users/${studentUserId}/enabled`, {
          cookie: admin,
          method: 'POST',
          body: { enabled: 'yes' },
        })
      ).status,
      400,
    );

    const disabled = await call(server.baseUrl, `/api/admin/users/${studentUserId}/enabled`, {
      cookie: admin,
      method: 'POST',
      body: { enabled: false },
    });
    assert.equal(disabled.status, 200);
    assert.equal(auditCount(server, 'user.disabled'), 1);
    assert.equal(
      (await call(server.baseUrl, '/api/review/queue', { cookie: studentCookie })).status,
      401,
      'a disabled account loses its session at once',
    );
    const users = await call(server.baseUrl, '/api/admin/users?limit=100', { cookie: admin });
    const listed = (users.body.items as Array<{ id: string; role: string; enabled: boolean }>).find(
      (user) => user.id === studentUserId,
    );
    assert.equal(listed?.role, 'reviewer');
    assert.equal(listed?.enabled, false);
  });
});
