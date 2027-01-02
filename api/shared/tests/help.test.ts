import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FAQ_ENTRIES,
  WORKSPACES,
  faqFor,
  helpLinksFor,
  helpPageFor,
  isWorkspace,
  supportContactFor,
  workspaceForRole,
} from '../help';

// Words that must never reach a student, parent, reviewer or admin screen.
const INTERNAL_WORDS = [
  'objective_id',
  'learner_id',
  'mastery',
  'null',
  'undefined',
  'json',
  'api/',
  'TASK-',
  'digest',
  'flag',
];

test('help: every workspace is linked to the help page, the FAQ and support', () => {
  for (const workspace of WORKSPACES) {
    const links = helpLinksFor(workspace);
    assert.ok(links, `${workspace} has no links`);
    assert.deepEqual(
      links.map((link) => link.id),
      ['help', 'faq', 'support'],
    );
    assert.deepEqual(
      links.map((link) => link.href),
      ['/help', '/help/faq', '/help/support'],
    );
    for (const link of links) assert.ok(link.label.trim().length > 0);
  }
});

test('help: all four workspaces are covered, and nothing else is', () => {
  assert.deepEqual([...WORKSPACES], ['student', 'parent', 'reviewer', 'admin']);
  assert.equal(isWorkspace('student'), true);
  assert.equal(isWorkspace('admin'), true);
});

test('help: an unknown workspace gets nothing back', () => {
  for (const value of ['teacher', 'Student', '', 'guardian', null, undefined, 42, {}]) {
    assert.equal(helpLinksFor(value), null, `${String(value)} should be refused`);
    assert.equal(faqFor(value), null, `${String(value)} should be refused`);
    assert.equal(helpPageFor(value), null, `${String(value)} should be refused`);
  }
});

test('help: the guardian role reads the parent workspace', () => {
  assert.equal(workspaceForRole('guardian'), 'parent');
  assert.equal(workspaceForRole('student'), 'student');
  assert.equal(workspaceForRole('reviewer'), 'reviewer');
  assert.equal(workspaceForRole('admin'), 'admin');
  assert.equal(workspaceForRole('owner'), null);
  assert.equal(workspaceForRole(null), null);
  assert.equal(workspaceForRole(undefined), null);
});

test('help: the FAQ a workspace reads holds the shared answers plus its own', () => {
  for (const workspace of WORKSPACES) {
    const entries = faqFor(workspace);
    assert.ok(entries && entries.length >= 3, `${workspace} has too few answers`);
    for (const entry of entries) {
      assert.ok(
        entry.audience === 'all' || entry.audience === workspace,
        `${workspace} sees an answer for ${entry.audience}`,
      );
    }
    assert.equal(
      entries.some((entry) => entry.audience === workspace),
      true,
      `${workspace} has no answer of its own`,
    );
  }
});

test('help: every question is plain words a family can read', () => {
  const ids = new Set<string>();
  for (const entry of FAQ_ENTRIES) {
    assert.equal(ids.has(entry.id), false, `duplicate id ${entry.id}`);
    ids.add(entry.id);
    assert.equal(entry.question.endsWith('?'), true, `${entry.id} question is not a question`);
    assert.ok(entry.question.length <= 120, `${entry.id} question is too long`);
    assert.ok(entry.answer.length >= 40 && entry.answer.length <= 400, `${entry.id} answer length`);
    const text = `${entry.question} ${entry.answer}`.toLowerCase();
    for (const word of INTERNAL_WORDS) {
      assert.equal(text.includes(word.toLowerCase()), false, `${entry.id} leaks "${word}"`);
    }
  }
});

test('help: the pages carry no names, emails or learner data', () => {
  const text = JSON.stringify(FAQ_ENTRIES).toLowerCase();
  assert.equal(text.includes('@'), false, 'an address is in the FAQ');
  assert.equal(/\b(px|learner|child)[-_ ]?\d/.test(text), false, 'a sample id is in the FAQ');
});

test('help: support is the in-app form when no mailbox is set', () => {
  const contact = supportContactFor();

  assert.deepEqual(contact, {
    channel: 'feedback',
    label: 'Send a message to support',
    href: '/help/support',
  });
  assert.equal(contact.href.includes('@'), false);
});

test('help: an owner-set support mailbox becomes the contact', () => {
  const contact = supportContactFor({ supportEmail: 'support@example.org' });

  assert.equal(contact.channel, 'email');
  assert.equal(contact.href, 'mailto:support@example.org');
});

test('help: a bad support mailbox falls back to the form and is not echoed', () => {
  const bad = ['not-an-address', 'two words@example.org', 'name@', '@example.org', 'x'.repeat(300), 42, null];

  for (const value of bad) {
    const contact = supportContactFor({ supportEmail: value });
    assert.equal(contact.channel, 'feedback');
    assert.equal(contact.href, '/help/support');
    if (typeof value === 'string' && value.length > 0) {
      assert.equal(contact.href.includes(value), false);
    }
  }
});

test('help: one call gives a workspace its links, answers and contact', () => {
  const page = helpPageFor('student', { supportEmail: 'support@example.org' });

  assert.equal(page?.workspace, 'student');
  assert.equal(page?.links.length, 3);
  assert.equal(page?.support.channel, 'email');
  assert.ok((page?.faq.length ?? 0) >= 3);
  assert.equal(
    page?.faq.some((entry) => entry.audience === 'student'),
    true,
  );
});

test('help: the reader cannot change the shared catalogue through what it is given', () => {
  const first = helpLinksFor('student');
  if (first && first[0]) first[0].label = 'changed';

  const second = helpLinksFor('student');
  assert.equal(second?.[0]?.label, 'Help');

  const faq = faqFor('admin');
  if (faq && faq[0]) faq[0].answer = 'changed';
  assert.notEqual(faqFor('admin')?.[0]?.answer, 'changed');
});
