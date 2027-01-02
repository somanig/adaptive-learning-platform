import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Auth, User } from 'firebase/auth';
import { onAuthStateChanged } from 'firebase/auth';
import axe from 'axe-core';
import { getFirebaseAuth } from '../src/lib/firebase';
import PracticePage from '../src/pages/PracticePage';
import ProgressPage from '../src/pages/ProgressPage';
import StartingCheckPage from '../src/pages/StartingCheckPage';
import StudentAppShell from '../src/components/StudentAppShell';
import { GuardianDashboard } from '../src/components/GuardianDashboard';
import { StudentConsentGate } from '../src/components/StudentConsentGate';
import p6 from '../data/curriculum-p6.json';
import App from '../src/App';
import { helpPageFor } from '../../api/shared/help';

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));

const user = {
  displayName: 'Sample Learner',
  uid: 'synthetic-student',
  email: 'synthetic-learner',
  getIdToken: vi.fn().mockResolvedValue('synthetic-token'),
} as unknown as User;

const profile = {
  persona: 'student' as const,
  fullName: 'Sample Learner',
  age: 11,
  primaryLevel: 6,
  mathsPathway: 'standard' as const,
  practiseAsStudent: true,
};

const summaryData = {
  attempts: 0, correct: 0, incorrect: 0, topicsPractised: 0,
  activityDaysLast7: 0, activityDatesLast7: [], lastActive: null,
  points: 0, streakDays: 0, recentAttempts: [], accuracyByTopic: [],
};

const question = {
  text: 'What is 2 + 3?',
  format: 'numeric',
  answer: '5',
  steps: ['Add 2 and 3.', 'The answer is 5.'],
  difficulty: 'easy',
  misconceptionTag: 'synthetic',
};

function json(data: unknown) {
  return { ok: true, status: 200, json: async () => data } as Response;
}

/** A stand-in for the Worker routes that the student screens read. */
function practiceServer() {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('/api/me/profile')) return json({ profile });
    if (url.includes('/api/me/consent-status')) return json({ active: true, linked: true, linkCode: null, scopes: ['all'] });
    if (url.includes('/api/me/summary')) return json(summaryData);
    if (url.includes('/api/me/curriculum')) return json({ rows: p6 });
    if (url.includes('/api/practice/next')) return json({ attemptId: 'attempt-1', curriculumTitle: 'Algebra', question });
    if (url.includes('/api/practice/answer')) {
      const body = JSON.parse(String(init?.body)) as { answer?: string; question?: { answer: string; steps: string[] } };
      const correct = body.answer === (body.question?.answer ?? question.answer);
      return json(correct
        ? { outcome: 'correct', correctAnswer: question.answer, steps: question.steps, duplicate: false, retry: false, tries: 1, pointsAwarded: 1, pointsBalance: 1 }
        : { outcome: 'incorrect', correctAnswer: question.answer, steps: question.steps, duplicate: false, retry: true, tries: 1, hint: 'Line up the digits by place value.' });
    }
    return json({});
  });
}

async function flush() {
  await act(async () => {
    for (let index = 0; index < 25; index += 1) await Promise.resolve();
  });
}

async function openPractice() {
  render(<PracticePage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Practice' }));
  await flush();
  return screen.findByLabelText('Topic');
}

async function startAlgebra() {
  const picker = await openPractice();
  fireEvent.change(picker, { target: { value: 'Algebra' } });
  fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));
  return screen.findByRole('heading', { name: 'What is 2 + 3?' });
}

function renderShell() {
  return render(
    <StudentAppShell
      user={user}
      profile={profile}
      topicRows={[]}
      curriculumId=""
      onTopicChange={vi.fn()}
      summary={summaryData}
      summaryLoading={false}
      summaryError=""
      onEditProfile={vi.fn()}
      onSignOut={vi.fn()}
      practiceContent={<div>Practice child</div>}
    />,
  );
}

function shellServer() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/api/world/wallet')) return json({ balance: 20, lifetimeEarned: 20, lifetimeSpent: 0, history: [] });
    return json({});
  });
}

async function axeViolations() {
  const results = await axe.run(document.body, {
    resultTypes: ['violations'],
    // jsdom has no layout, so axe cannot measure rendered colour; the contrast
    // check below reads the real stylesheet values instead.
    rules: { 'color-contrast': { enabled: false } },
  });
  return results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.html).join(' | ')}`);
}

/** WCAG 1.3.1 / 2.4.10: heading levels must not skip. */
function headingLevels() {
  return [...document.body.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((heading) => Number(heading.tagName[1]));
}

function expectNoSkippedHeading(levels: number[]) {
  for (let index = 1; index < levels.length; index += 1) {
    expect(levels[index]! - levels[index - 1]!).toBeLessThanOrEqual(1);
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
    if (typeof callback === 'function') (callback as (nextUser: User | null) => void)(user);
    return vi.fn();
  });
});

describe('student and parent screens have no automated accessibility violations', () => {
  it('practice topic picker', async () => {
    vi.stubGlobal('fetch', practiceServer());
    await openPractice();
    expect(await axeViolations()).toEqual([]);
    expectNoSkippedHeading(headingLevels());
  });

  it('practice question and its feedback', async () => {
    vi.stubGlobal('fetch', practiceServer());
    const heading = await startAlgebra();
    expect(heading).toHaveFocus();
    expect(await axeViolations()).toEqual([]);

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /check my answer/i }));
    const feedback = (await screen.findByText(/that is correct/i)).closest('[role="status"]');
    expect(feedback).not.toBeNull();
    expect(feedback).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
    expectNoSkippedHeading(headingLevels());
  });

  it('progress page', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ progress: { attempts: 0, correct: 0, topics: [] } })));
    render(<ProgressPage />);
    await flush();
    expect(await axeViolations()).toEqual([]);
    expectNoSkippedHeading(headingLevels());
  });

  it('starting check', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ needed: false })));
    render(<StartingCheckPage />);
    await flush();
    expect(await axeViolations()).toEqual([]);
    expectNoSkippedHeading(headingLevels());
  });

  it('guardian consent screen', async () => {
    render(<StudentConsentGate linkCode="A3K9P2" checking={false} onRefresh={vi.fn()} onSignOut={vi.fn()} />);
    expect(await axeViolations()).toEqual([]);
    expectNoSkippedHeading(headingLevels());
  });

  it('parent dashboard with a linked child', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/summary')) {
        return json({
          attempts: 2, correct: 1, incorrect: 1, topicsPractised: 1, lastActive: '2026-12-31 10:00:00',
          activityDaysLast7: 1, activityByDay: [{ day: '2026-12-31', attempts: 2 }],
          topicBreakdown: [{ topic: 'Fractions', attempts: 2, correct: 1, incorrect: 1, accuracy: 50, lastAttemptAt: '2026-12-31 10:00:00' }],
          recentActivity: [{ attemptId: 'attempt-1', topic: 'Fractions', outcome: 'correct', createdAt: '2026-12-31 10:00:00' }],
          loginHistory: ['2026-12-31 09:00:00'],
          topicWindowDays: 30,
        });
      }
      if (url.includes('/api/guardian/children')) {
        return json({
          children: [{
            learnerId: 'child-1', fullName: 'Synthetic Child', primaryLevel: 4, mathsPathway: null,
            consentActive: true, scopes: ['all'], linkedAt: '2026-12-31T00:00:00Z',
          }],
        });
      }
      return json({});
    }));
    render(<GuardianDashboard user={user} onSignOut={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: 'Synthetic Child' })).toBeInTheDocument();
    await flush();
    expect(await axeViolations()).toEqual([]);
    expectNoSkippedHeading(headingLevels());
  });

  it('student shell, with the support dialog open', async () => {
    vi.stubGlobal('fetch', shellServer());
    renderShell();
    await flush();
    expect(await axeViolations()).toEqual([]);
    expectNoSkippedHeading(headingLevels());

    fireEvent.click(screen.getByRole('button', { name: /support medhora/i }));
    expect(await screen.findByRole('dialog', { name: 'Support Medhora' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });
});

describe('keyboard path through a practice answer', () => {
  it('takes focus to the question, checks the answer with Enter and moves focus to the result', async () => {
    vi.stubGlobal('fetch', practiceServer());
    const heading = await startAlgebra();

    // A keyboard user arrives on the question itself.
    expect(heading).toHaveFocus();
    expect(heading.tagName).toBe('H2');

    const answerBox = screen.getByLabelText('Your answer');
    expect(answerBox).toHaveAttribute('aria-describedby', 'practice-question');
    answerBox.focus();
    expect(answerBox).toHaveFocus();
    fireEvent.change(answerBox, { target: { value: '5' } });

    const check = screen.getByRole('button', { name: /check my answer/i });
    check.focus();
    expect(check).toHaveFocus();
    fireEvent.keyDown(check, { key: 'Enter' });
    fireEvent.click(check);

    // The result is announced by a live region and also holds focus.
    const feedback = (await screen.findByText(/that is correct/i)).closest('[role="status"]');
    expect(feedback).not.toBeNull();
    expect(feedback).toHaveFocus();
  });

  it('keeps the retry result reachable from the keyboard', async () => {
    vi.stubGlobal('fetch', practiceServer());
    await startAlgebra();

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: /check my answer/i }));

    const feedback = (await screen.findByText(/not quite/i)).closest('[role="status"]');
    expect(feedback).not.toBeNull();
    expect(feedback).toHaveFocus();

    const tryAgain = within(feedback as HTMLElement).getByRole('button', { name: /try again/i });
    tryAgain.focus();
    fireEvent.click(tryAgain);

    // Focus goes back to the answer box so the child can type straight away.
    await waitFor(() => expect(screen.getByLabelText('Your answer')).toHaveFocus());
  });
});

describe('keyboard path through consent and the child link', () => {
  it('reaches the consent screen buttons with the keyboard and shows the code as text', async () => {
    const onRefresh = vi.fn();
    render(<StudentConsentGate linkCode="A3K9P2" checking={false} onRefresh={onRefresh} onSignOut={vi.fn()} />);

    expect(screen.getByTestId('student-link-code')).toHaveTextContent('A3K9P2');
    const refresh = screen.getByRole('button', { name: /check again/i });
    refresh.focus();
    expect(refresh).toHaveFocus();
    fireEvent.keyDown(refresh, { key: 'Enter' });
    fireEvent.click(refresh);
    expect(onRefresh).toHaveBeenCalledTimes(1);

    const signOut = screen.getByRole('button', { name: /sign out/i });
    signOut.focus();
    expect(signOut).toHaveFocus();
  });

  it('links a child with the keyboard and announces the result', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/guardian/children')) return json({ children: [] });
      if (url.includes('/link')) return json({ linked: true, learnerId: 'child-1' });
      return json({});
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<GuardianDashboard user={user} onSignOut={vi.fn()} />);
    await flush();

    const code = screen.getByLabelText('Child link code');
    expect(code).toBeInTheDocument();
    code.focus();
    expect(code).toHaveFocus();
    fireEvent.change(code, { target: { value: 'A3K9P2' } });

    const submit = screen.getByRole('button', { name: /link child/i });
    submit.focus();
    fireEvent.click(submit);

    const notice = await screen.findByRole('status');
    expect(notice).toHaveTextContent(/child account linked/i);
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/link'))).toBe(true);
  });
});

describe('student shell is reachable without a mouse', () => {
  it('offers a skip link as the first thing a keyboard user meets', async () => {
    vi.stubGlobal('fetch', shellServer());
    renderShell();
    await flush();

    const skip = screen.getByRole('link', { name: /skip to main content/i });
    expect(skip).toHaveAttribute('href', '#mh-main');
    expect(document.querySelector('main#mh-main')).not.toBeNull();
    expect(screen.getByRole('main', { name: '' })).toBeTruthy();
  });

  it('moves focus to the content and announces the area when the student switches area', async () => {
    vi.stubGlobal('fetch', shellServer());
    renderShell();
    await flush();

    const navigation = screen.getByRole('complementary', { name: 'Main navigation' });
    const practice = within(navigation).getByRole('button', { name: 'Practice' });
    expect(within(navigation).getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    practice.focus();
    fireEvent.click(practice);

    await waitFor(() => expect(document.querySelector('main#mh-main')).toHaveFocus());
    expect(practice).toHaveAttribute('aria-current', 'page');
    expect(document.body.textContent).toContain('Practice opened');
  });

  it('closes the support dialog with Escape and returns focus to the button that opened it', async () => {
    vi.stubGlobal('fetch', shellServer());
    renderShell();
    await flush();

    const support = screen.getByRole('button', { name: /support medhora/i });
    support.focus();
    fireEvent.click(support);

    const dialog = await screen.findByRole('dialog', { name: 'Support Medhora' });
    expect(dialog.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Support Medhora' })).toBeNull());
    expect(support).toHaveFocus();
  });
});

describe('colour pairs on student and parent screens meet WCAG AA', () => {
  const root = join(__dirname, '..');
  const styles = {
    global: readFileSync(join(root, 'src/styles/global.css'), 'utf8'),
    shell: readFileSync(join(root, 'src/components/StudentAppShell.css'), 'utf8'),
    world: readFileSync(join(root, 'src/styles/world.css'), 'utf8'),
    classPages: readFileSync(join(root, 'src/components/class-pages.css'), 'utf8'),
    nextSteps: readFileSync(join(root, 'src/styles/next-steps.css'), 'utf8'),
    startingCheck: readFileSync(join(root, 'src/styles/starting-check.css'), 'utf8'),
  };

  function declarations(css: string, selector: string) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rule = new RegExp(`(?:^|[},])\\s*[^{}]*${escaped}[^{}]*\\{([^{}]*)\\}`, 'm').exec(css);
    if (!rule) throw new Error(`No rule found for ${selector}`);
    return rule[1]!;
  }

  function value(css: string, selector: string, property: 'color' | 'background') {
    const body = declarations(css, selector);
    const match = new RegExp(`(?<![-\\w])${property}:\\s*(#[0-9a-fA-F]{3,6}|var\\(--[a-z-]+\\))`).exec(body);
    if (!match) throw new Error(`No ${property} for ${selector}`);
    const raw = match[1]!;
    if (!raw.startsWith('var(')) return raw;
    const token = raw.slice(6, -1);
    const tokenRule = new RegExp(`${token}:\\s*(#[0-9a-fA-F]{3,6})`).exec(css);
    if (!tokenRule) throw new Error(`No value for ${token}`);
    return tokenRule[1]!;
  }

  function luminance(hex: string) {
    const clean = hex.replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((part) => part + part).join('') : clean;
    const [r, g, b] = [0, 2, 4].map((start) => {
      const channel = parseInt(full.slice(start, start + 2), 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrast(foreground: string, background: string) {
    const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a) as [number, number];
    return (light + 0.05) / (dark + 0.05);
  }

  // Each pair is a real rule from the student or parent screens. Text is small,
  // so the AA threshold is 4.5:1.
  const pairs: { file: keyof typeof styles; selector: string; background: string }[] = [
    { file: 'shell', selector: '.mh-eyebrow', background: '#ffffff' },
    { file: 'shell', selector: '.mh-topic-card small', background: '#ffffff' },
    { file: 'shell', selector: '.mh-recent-row small', background: '#ffffff' },
    { file: 'shell', selector: '.mh-card-foot', background: '#ffffff' },
    { file: 'shell', selector: '.mh-doorway small', background: '#ffffff' },
    { file: 'shell', selector: '.mh-profile-chip span', background: '#ffffff' },
    { file: 'shell', selector: '.mh-progress-row small', background: '#ffffff' },
    { file: 'shell', selector: '.mh-empty-inline p', background: '#ffffff' },
    { file: 'shell', selector: '.mh-source-note', background: '#ffffff' },
    { file: 'shell', selector: '.mh-muted', background: '#ffffff' },
    { file: 'shell', selector: '.mh-error', background: '#ffffff' },
    { file: 'shell', selector: '.mh-question-text', background: '#ffffff' },
    { file: 'world', selector: '.w-note', background: '#ffffff' },
    { file: 'world', selector: '.w-shop-note', background: '#ffffff' },
    { file: 'world', selector: '.w-popover-meta', background: '#ffffff' },
    { file: 'world', selector: '.w-price', background: '#fef3c7' },
    { file: 'classPages', selector: '.class-privacy-note', background: '#ffffff' },
    { file: 'nextSteps', selector: '.next-steps-eyebrow', background: '#ffffff' },
    { file: 'startingCheck', selector: '.starting-check-eyebrow', background: '#ffffff' },
    { file: 'global', selector: '.guardian-card-heading p', background: '#ffffff' },
    { file: 'global', selector: '.guardian-evidence-note', background: '#ffffff' },
    { file: 'global', selector: '.guardian-recent-list small', background: '#ffffff' },
    { file: 'global', selector: '.guardian-tab-description', background: '#ffffff' },
    { file: 'global', selector: '.guardian-topic-table small', background: '#ffffff' },
    { file: 'global', selector: '.guardian-metrics span', background: '#ffffff' },
    { file: 'global', selector: '.guardian-child-heading p', background: '#ffffff' },
    { file: 'global', selector: '.guardian-empty-state', background: '#ffffff' },
    { file: 'global', selector: '.guardian-consent-prompt p', background: '#ffffff' },
    { file: 'global', selector: '.guardian-outcome', background: '#f2edf7' },
    { file: 'global', selector: '.guardian-outcome.is-incorrect', background: '#fff2df' },
    { file: 'global', selector: '.muted-copy', background: '#ffffff' },
    { file: 'global', selector: '.guardian-page-heading p', background: '#faf8ff' },
  ];

  it('has no pair below 4.5:1', () => {
    const failures = pairs.flatMap(({ file, selector, background }) => {
      const css = styles[file];
      const ratio = contrast(value(css, selector, 'color'), background);
      return ratio < 4.5 ? [`${file} ${selector}: ${ratio.toFixed(2)}:1 on ${background}`] : [];
    });
    expect(failures).toEqual([]);
  });

  it('keeps the hero kicker readable on the darkest and lightest ends of the gradient', () => {
    const kicker = value(styles.shell, '.mh-hero-kicker', 'color');
    const hero = declarations(styles.shell, '.mh-hero');
    const gradient = /linear-gradient\([^)]*\)/.exec(hero)?.[0] ?? '';
    const stops = [...gradient.matchAll(/#[0-9a-fA-F]{3,6}/g)].map((match) => match[0]);
    expect(stops.length).toBeGreaterThan(0);
    for (const stop of stops) {
      expect(contrast(kicker, stop)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('the help page has no automated accessibility violations', () => {
  it('help, common questions and support', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/help')) return json(helpPageFor('student'));
      return json({});
    }));
    window.history.pushState({}, '', '/help');
    render(<App />);

    expect(await screen.findByText('What if an answer is wrong?')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    expectNoSkippedHeading(headingLevels());
    expect(screen.getByRole('heading', { level: 1, name: /help, questions and support/i })).toBeInTheDocument();
  });
});
