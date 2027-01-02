import { describe, expect, it } from 'vitest';
import { createWorker } from '../worker/index';
import { WORKSPACES } from '../../api/shared/help';

// TASK-083. The help page is read through the real MEDHORA Worker. It holds no
// learner data, so it answers before a child signs in; the workspace must be
// named, and the support mailbox is owner configuration, never request input.

type HelpBody = {
  workspace: string;
  links: { id: string; href: string; label: string }[];
  faq: { id: string; audience: string; question: string; answer: string }[];
  support: { channel: string; label: string; href: string };
  error?: string;
};

const worker = createWorker(async () => {
  throw new Error('The help page must not need a sign-in.');
});

const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-test-project',
};

function helpRequest(
  query: string,
  options: { method?: string; token?: string } = {},
) {
  return new Request(`https://medhora.test/api/help${query}`, {
    method: options.method ?? 'GET',
    ...(options.token ? { headers: { Authorization: `Bearer ${options.token}` } } : {}),
  });
}

async function readHelp(query: string, options: Parameters<typeof helpRequest>[1] = {}, extraEnv = {}) {
  const response = await worker.fetch(helpRequest(query, options), { ...env, ...extraEnv });
  return { response, body: await response.json() as HelpBody };
}

describe('the help route', () => {
  it('answers every workspace without a sign-in', async () => {
    for (const workspace of WORKSPACES) {
      const { response, body } = await readHelp(`?workspace=${workspace}`);
      expect(response.status).toBe(200);
      expect(body.workspace).toBe(workspace);
      expect(body.links.map((link) => link.id)).toEqual(['help', 'faq', 'support']);
      expect(body.links.map((link) => link.href)).toEqual(['/help', '/help/faq', '/help/support']);
      expect(body.support.channel).toBe('feedback');
      expect(response.headers.get('Cache-Control')).toBe('no-store');
    }
  });

  it('gives a workspace the shared answers plus its own', async () => {
    const { body } = await readHelp('?workspace=parent');
    expect(body.faq.length).toBe(5);
    expect(body.faq.filter((entry) => entry.audience === 'all')).toHaveLength(3);
    expect(body.faq.map((entry) => entry.id)).toContain('faq.add_child');
    expect(body.faq.map((entry) => entry.id)).not.toContain('faq.stuck');
  });

  it('shows a learner their own answers only', async () => {
    const { body } = await readHelp('?workspace=student');
    const ids = body.faq.map((entry) => entry.id);
    expect(ids).toContain('faq.wrong_answer');
    expect(ids).not.toContain('faq.change_role');
  });

  it('refuses a workspace that is missing or unknown', async () => {
    const missing = await readHelp('');
    expect(missing.response.status).toBe(400);
    expect(missing.body.error).toMatch(/workspace is required/);
    const unknown = await readHelp('?workspace=parent-guardian');
    expect(unknown.response.status).toBe(400);
    expect(unknown.body.error).toMatch(/no help page/);
  });

  it('answers only the method it serves', async () => {
    const posted = await readHelp('?workspace=student', { method: 'POST' });
    expect(posted.response.status).toBe(405);
    const deleted = await readHelp('?workspace=student', { method: 'DELETE' });
    expect(deleted.response.status).toBe(405);
  });

  it('uses the configured support mailbox and ignores a bad one', async () => {
    const set = await readHelp('?workspace=parent', {}, { SUPPORT_EMAIL: 'team@example.school' });
    expect(set.body.support).toEqual({
      channel: 'email',
      label: 'Email support',
      href: 'mailto:team@example.school',
    });

    const bad = await readHelp('?workspace=parent', {}, { SUPPORT_EMAIL: 'not-an-address' });
    expect(bad.body.support.channel).toBe('feedback');
    expect(JSON.stringify(bad.body)).not.toContain('not-an-address');
  });

  it('never lets a caller set the mailbox through the query', async () => {
    const { body } = await readHelp('?workspace=student&supportEmail=someone@example.com');
    expect(body.support.channel).toBe('feedback');
    expect(JSON.stringify(body)).not.toContain('someone@example.com');
  });

  it('hands out copies, so one reader cannot change the text for the next', async () => {
    const first = await readHelp('?workspace=student');
    first.body.faq[0]!.question = 'Changed by a caller';
    first.body.links[0]!.href = '/elsewhere';
    const second = await readHelp('?workspace=student');
    expect(second.body.faq[0]!.question).not.toBe('Changed by a caller');
    expect(second.body.links[0]!.href).toBe('/help');
  });

  it('keeps internal words out of the answers', async () => {
    const blocked = [/objective_id/i, /mastery/i, /\bjson\b/i, /TASK-/i, /\bdigest\b/i, /\bflag\b/i, /\buid\b/i];
    for (const workspace of WORKSPACES) {
      const { body } = await readHelp(`?workspace=${workspace}`);
      const text = body.faq.map((entry) => `${entry.question} ${entry.answer}`).join(' ');
      for (const pattern of blocked) expect(text).not.toMatch(pattern);
    }
  });

  it('answers with no database configured, because the text is static', async () => {
    const response = await worker.fetch(helpRequest('?workspace=admin'), { ENVIRONMENT: 'test' });
    expect(response.status).toBe(200);
    const body = await response.json() as HelpBody;
    expect(body.workspace).toBe('admin');
  });
});
