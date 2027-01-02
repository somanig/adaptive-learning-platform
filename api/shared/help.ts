// TASK-083: the help page, FAQ and support contact that every workspace links to.
// Static text only: no tables, no network, no learner data. Anyone signed in with
// a known role may read it, and an unknown workspace gets nothing back.

export type Workspace = 'student' | 'parent' | 'reviewer' | 'admin';

export const WORKSPACES: readonly Workspace[] = ['student', 'parent', 'reviewer', 'admin'];

export type HelpLinkId = 'help' | 'faq' | 'support';

export interface HelpLink {
  id: HelpLinkId;
  href: string;
  label: string;
}

export type FaqAudience = 'all' | Workspace;

export interface FaqEntry {
  id: string;
  audience: FaqAudience;
  question: string;
  answer: string;
}

export interface SupportContact {
  channel: 'feedback' | 'email';
  label: string;
  href: string;
}

export interface HelpPage {
  workspace: Workspace;
  links: readonly HelpLink[];
  faq: readonly FaqEntry[];
  support: SupportContact;
}

const HELP_LINKS: readonly HelpLink[] = [
  { id: 'help', href: '/help', label: 'Help' },
  { id: 'faq', href: '/help/faq', label: 'Questions people often ask' },
  { id: 'support', href: '/help/support', label: 'Send a message to support' },
];

// Plain words only. No internal codes, no store names, no promise the product
// does not keep.
export const FAQ_ENTRIES: readonly FaqEntry[] = [
  {
    id: 'faq.topic_not_open',
    audience: 'all',
    question: 'Why can I not open a topic yet?',
    answer:
      'A topic opens for practice after it has been checked and released. If a topic is not ready you will see it greyed out, and it will appear once it is released.',
  },
  {
    id: 'faq.check_not_practice',
    audience: 'all',
    question: 'What is the difference between practice and a check?',
    answer:
      'Practice helps you learn, and you can use hints. A check has no hints, and it is the only way a topic is shown as learned.',
  },
  {
    id: 'faq.come_back',
    audience: 'all',
    question: 'Why does a topic come back after a while?',
    answer:
      'Coming back to a topic after some days helps you remember it. A short check later keeps it fresh.',
  },
  {
    id: 'faq.wrong_answer',
    audience: 'student',
    question: 'What if an answer is wrong?',
    answer:
      'You get one small hint and a chance to try again. Nothing is lost, and you can practise the topic again later.',
  },
  {
    id: 'faq.stuck',
    audience: 'student',
    question: 'What do I do if something does not work?',
    answer:
      'Send a message to support from this page. Say what you were doing and what you saw, and do not type your password or anyone else’s name.',
  },
  {
    id: 'faq.add_child',
    audience: 'parent',
    question: 'How do I add my child?',
    answer:
      'Open the guardian area and follow the link steps. Your child becomes able to practise after you give consent.',
  },
  {
    id: 'faq.who_sees_work',
    audience: 'parent',
    question: 'Who can see my child’s work?',
    answer:
      'You can, and staff can when their role needs it. Other families cannot see your child’s work.',
  },
  {
    id: 'faq.review_meaning',
    audience: 'reviewer',
    question: 'When is a question ready to release?',
    answer:
      'A question is ready when the required review checks have passed and the topic has its approvals. A topic is released only after that.',
  },
  {
    id: 'faq.change_role',
    audience: 'admin',
    question: 'How do I change what someone can do?',
    answer:
      'An administrator changes the account role in the admin area. The change is recorded with who made it and when.',
  },
];

const SUPPORT_FALLBACK: SupportContact = {
  channel: 'feedback',
  label: 'Send a message to support',
  href: '/help/support',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
const MAX_EMAIL_LENGTH = 254;

export function isWorkspace(value: unknown): value is Workspace {
  return typeof value === 'string' && (WORKSPACES as readonly string[]).includes(value);
}

/** The workspace a signed-in role sees. The guardian role is the parent workspace. */
export function workspaceForRole(role: unknown): Workspace | null {
  if (role === 'guardian') return 'parent';
  return isWorkspace(role) ? role : null;
}

export function helpLinksFor(workspace: unknown): readonly HelpLink[] | null {
  if (!isWorkspace(workspace)) return null;
  return HELP_LINKS.map((link) => ({ ...link }));
}

export function faqFor(workspace: unknown): readonly FaqEntry[] | null {
  if (!isWorkspace(workspace)) return null;
  return FAQ_ENTRIES.filter(
    (entry) => entry.audience === 'all' || entry.audience === workspace,
  ).map((entry) => ({ ...entry }));
}

/**
 * The support contact is the in-app form unless an owner sets a support mailbox.
 * A value that is not a plain address is ignored, so a bad setting can never
 * become a broken or unsafe link.
 */
export function supportContactFor(options: { supportEmail?: unknown } = {}): SupportContact {
  const candidate = options.supportEmail;
  if (
    typeof candidate === 'string' &&
    candidate.length <= MAX_EMAIL_LENGTH &&
    EMAIL_PATTERN.test(candidate)
  ) {
    return {
      channel: 'email',
      label: 'Email support',
      href: `mailto:${candidate}`,
    };
  }
  return { ...SUPPORT_FALLBACK };
}

export function helpPageFor(
  workspace: unknown,
  options: { supportEmail?: unknown } = {},
): HelpPage | null {
  if (!isWorkspace(workspace)) return null;
  const links = helpLinksFor(workspace);
  const faq = faqFor(workspace);
  if (!links || !faq) return null;
  return { workspace, links, faq, support: supportContactFor(options) };
}
