import assert from 'node:assert/strict';
import test from 'node:test';
import { WORKSPACES } from '../../shared';
import { createTestApp, requestJson } from './helpers';

async function readHelp(query: string, token: string | null = null): Promise<Response> {
  const { app } = createTestApp();
  return app.fetch(requestJson(`/api/help${query}`, 'GET', token));
}

test('help route: every workspace reads its page without a sign-in', async () => {
  for (const workspace of WORKSPACES) {
    const response = await readHelp(`?workspace=${workspace}`);
    assert.equal(response.status, 200, `${workspace} should read the help page`);

    const body = (await response.json()) as {
      workspace: string;
      links: { id: string; href: string }[];
      faq: { audience: string }[];
      support: { channel: string; href: string };
    };
    assert.equal(body.workspace, workspace);
    assert.deepEqual(
      body.links.map((link) => link.id),
      ['help', 'faq', 'support'],
    );
    assert.deepEqual(
      body.links.map((link) => link.href),
      ['/help', '/help/faq', '/help/support'],
    );
    assert.ok(body.faq.length >= 3);
    for (const entry of body.faq) {
      assert.ok(entry.audience === 'all' || entry.audience === workspace);
    }
    assert.equal(body.support.channel, 'feedback');
  }
});

test('help route: a missing or unknown workspace is refused', async () => {
  const missing = await readHelp('');
  const unknown = await readHelp('?workspace=teacher');
  const empty = await readHelp('?workspace=');

  assert.equal(missing.status, 400);
  assert.equal(unknown.status, 400);
  assert.equal(empty.status, 400);

  const body = (await unknown.json()) as { error?: string };
  assert.equal(body.error, 'bad_request');
});

test('help route: a caller cannot set the support mailbox', async () => {
  const response = await readHelp('?workspace=parent&supportEmail=someone@example.org');
  const body = (await response.json()) as { support: { channel: string; href: string } };

  assert.equal(body.support.channel, 'feedback');
  assert.equal(body.support.href, '/help/support');
  assert.equal(body.support.href.includes('@'), false);
});

test('help route: the page holds no learner data and no names', async () => {
  const response = await readHelp('?workspace=student');
  const text = await response.text();

  assert.equal(text.includes('@'), false);
  assert.equal(text.toLowerCase().includes('learner_id'), false);
  assert.equal(text.toLowerCase().includes('objective_id'), false);
});
