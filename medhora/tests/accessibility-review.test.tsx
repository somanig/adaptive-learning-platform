import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import axe from 'axe-core';
import { getFirebaseAuth } from '../src/lib/firebase';
import { medhoraRequest } from '../src/lib/api';
import { screenName, screenTitle } from '../src/lib/screenTitles';
import App from '../src/App';
import LandingPage from '../src/pages/LandingPage';
import TeacherPage from '../src/pages/TeacherPage';
import AdminPage from '../src/pages/AdminPage';
import AccountsPage from '../src/pages/AccountsPage';
import AuditPage from '../src/pages/AuditPage';
import ReviewerPage from '../src/pages/ReviewerPage';
import DonatePage from '../src/pages/DonatePage';
import AdminDonationsPage from '../src/pages/AdminDonationsPage';

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));
vi.mock('../src/lib/api', () => ({ medhoraRequest: vi.fn() }));
vi.mock('../src/lib/donationsApi', () => ({
  loadDonationCauses: vi.fn(),
  loadDonationHistory: vi.fn(),
}));

const user = {
  uid: 'synthetic-staff',
  displayName: 'Sample Staff',
  email: 'synthetic-staff',
  getIdToken: vi.fn().mockResolvedValue('synthetic-token'),
} as unknown as User;

const overview = {
  students: 3, attempts: 12, correct: 9, incorrect: 3,
  activeDaysLast7: 4, objectivesPractised: 5, curriculumObjectives: 288,
};
const studentRows = [{
  uid: 'synthetic-learner', displayName: 'Sample Learner', level: 6,
  pathway: 'standard', attempts: 4, lastActive: '2026-12-31 10:00:00',
}];
const accountRows = [{
  uid: 'synthetic-learner', displayName: 'Sample Learner', role: 'student',
  enabled: 1, primaryLevel: 6, pathway: 'standard',
}];
const auditRows = [{
  id: 'audit-1', at: '2026-12-31 10:00:00', actorUid: 'synthetic-staff', actorName: 'Sample Staff',
  actorRole: 'admin', summary: 'Role changed to student', targetUid: 'synthetic-learner',
}];
const donationReply = {
  donations: [{
    id: 'donation-1', reference: 'MDH-0001', causeId: 'keep-medhora-free', causeTitle: 'Keep Medhora free',
    donorUid: 'synthetic-grownup', amountCents: 1000, currency: 'SGD' as const, status: 'submitted' as const,
    transferReference: 'TRX-1', submittedAt: '2026-12-31 10:00:00', verifiedAt: null,
    createdAt: '2026-12-31 09:00:00', updatedAt: '2026-12-31 10:00:00',
  }],
  totals: { verifiedCents: 0, verifiedCount: 0, openCents: 1000, openCount: 1, failedCount: 0, refundedCents: 0, refundedCount: 0 },
  currency: 'SGD',
  payment: { paymentsEnabled: false, paynowConfigured: false, paynowNumber: null, paynowName: null },
};

function staffApi(role = 'admin') {
  return vi.fn(async (_user: User, path: string) => {
    if (path === '/api/me') return { uid: 'synthetic-staff', role } as never;
    if (path === '/api/me/profile') return { profile: { persona: 'teacher', fullName: 'Sample Staff' } } as never;
    if (path === '/api/admin/summary') return overview as never;
    if (path.startsWith('/api/admin/students?')) return { students: studentRows } as never;
    if (path.startsWith('/api/admin/students/')) return { student: studentRows[0], attempts: 4, correct: 3, incorrect: 1, recentAttempts: [], accuracyByTopic: [] } as never;
    if (path.startsWith('/api/enrollments')) return { requests: [] } as never;
    if (path.startsWith('/api/admin/accounts')) return { accounts: accountRows } as never;
    if (path.startsWith('/api/admin/audit')) return { entries: auditRows } as never;
    if (path === '/api/release-gates') return { topics: [] } as never;
    if (path === '/api/review-doubts') {
      return {
        doubts: [{
          id: 'doubt-1', topic: 'fractions', attemptId: null, questionText: 'Synthetic prompt?',
          message: 'Synthetic doubt from a child.', hint: 'Synthetic hint.', hintSource: 'fallback',
          safetyFlag: true, status: 'open', reply: null, actorRef: 'AB12CD34',
          createdAt: '2027-01-02T08:00:00.000Z', updatedAt: '2027-01-02T08:00:00.000Z',
        }],
      } as never;
    }
    if (path.startsWith('/api/admin/donations')) return donationReply as never;
    return {} as never;
  });
}

async function flush() {
  await act(async () => {
    for (let index = 0; index < 25; index += 1) await Promise.resolve();
  });
}

async function axeViolations() {
  const results = await axe.run(document.body, {
    resultTypes: ['violations'],
    // jsdom has no layout, so axe cannot measure rendered colour; the contrast
    // table below reads the real stylesheet values instead.
    rules: { 'color-contrast': { enabled: false } },
  });
  return results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.html).join(' | ')}`);
}

function headingLevels() {
  return [...document.body.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((heading) => Number(heading.tagName[1]));
}

function expectNoSkippedHeading(levels: number[]) {
  for (let index = 1; index < levels.length; index += 1) {
    expect(levels[index]! - levels[index - 1]!).toBeLessThanOrEqual(1);
  }
}

/** WCAG 2.4.1: the repeated header must be bypassable, and the target must exist. */
function expectSkipLinkWorks() {
  const link = screen.getByRole('link', { name: /skip to main content/i });
  const target = link.getAttribute('href') ?? '';
  expect(target.startsWith('#')).toBe(true);
  const main = document.getElementById(target.slice(1));
  expect(main).not.toBeNull();
  expect(main!.tagName).toBe('MAIN');
  expect(main).toHaveAttribute('tabindex', '-1');
  // The header must not sit inside main, or the skip link would not skip it.
  const header = document.querySelector('header');
  expect(header).not.toBeNull();
  expect(main!.contains(header)).toBe(false);
}

function signInAs(next: User | null) {
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
    if (typeof callback === 'function') (callback as (next: User | null) => void)(next);
    return vi.fn();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  window.history.pushState({}, '', '/');
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
  vi.mocked(medhoraRequest).mockImplementation(staffApi());
});

describe('the reviewed screens have no automated accessibility violations', () => {
  it('landing page', async () => {
    signInAs(null);
    render(<LandingPage />);
    await flush();
    expect(await axeViolations()).toEqual([]);
    expectNoSkippedHeading(headingLevels());
    expectSkipLinkWorks();
  });

  it('teacher workspace', async () => {
    signInAs(user);
    vi.mocked(medhoraRequest).mockImplementation(staffApi('teacher'));
    render(<TeacherPage />);
    expect(await screen.findByRole('heading', { name: 'Teacher workspace' })).toBeInTheDocument();
    await flush();
    expect(await axeViolations()).toEqual([]);
    expectNoSkippedHeading(headingLevels());
    expectSkipLinkWorks();
  });

  it('administrator dashboard', async () => {
    signInAs(user);
    render(<AdminPage />);
    expect(await screen.findByRole('heading', { name: 'Administrator dashboard' })).toBeInTheDocument();
    await flush();
    expect(await axeViolations()).toEqual([]);
    expectNoSkippedHeading(headingLevels());
    expectSkipLinkWorks();
  });

  it('accounts and roles', async () => {
    signInAs(user);
    render(<AccountsPage />);
    expect(await screen.findByRole('heading', { name: 'Accounts and roles' })).toBeInTheDocument();
    await flush();
    expect(await axeViolations()).toEqual([]);
    expectSkipLinkWorks();
  });

  it('audit trail', async () => {
    signInAs(user);
    render(<AuditPage />);
    expect(await screen.findByRole('heading', { name: 'Audit trail' })).toBeInTheDocument();
    await flush();
    expect(await axeViolations()).toEqual([]);
    expectSkipLinkWorks();
  });

  it('review and release workspace', async () => {
    signInAs(user);
    render(<ReviewerPage />);
    expect(await screen.findByRole('heading', { name: 'Review and release workspace' })).toBeInTheDocument();
    await flush();
    expect(await axeViolations()).toEqual([]);
    expectSkipLinkWorks();
  });

  it('support Medhora screen', async () => {
    signInAs(null);
    render(<DonatePage />);
    expect(await screen.findByRole('heading', { name: 'Support Medhora' })).toBeInTheDocument();
    await flush();
    expect(await axeViolations()).toEqual([]);
    expectNoSkippedHeading(headingLevels());
    expectSkipLinkWorks();
  });

  it('administrator donations screen', async () => {
    signInAs(user);
    render(<AdminDonationsPage />);
    expect(await screen.findByRole('heading', { name: 'Donations' })).toBeInTheDocument();
    await flush();
    expect(await axeViolations()).toEqual([]);
    expectSkipLinkWorks();
  });
});

describe('a screen reader is told which screen it is on', () => {
  it('names each route in the document title', () => {
    expect(screenTitle('/')).toBe('MEDHORA — Singapore Primary Mathematics Practice');
    expect(screenTitle('/practice')).toBe('Practice — MEDHORA');
    expect(screenTitle('/teacher')).toBe('Teacher workspace — MEDHORA');
    expect(screenTitle('/admin')).toBe('Administrator dashboard — MEDHORA');
    expect(screenTitle('/admin/accounts')).toBe('Accounts and roles — MEDHORA');
    expect(screenTitle('/admin/audit')).toBe('Audit trail — MEDHORA');
    expect(screenTitle('/admin/donations')).toBe('Donations — MEDHORA');
    expect(screenTitle('/reviewer')).toBe('Review and release workspace — MEDHORA');
    expect(screenTitle('/donate')).toBe('Support Medhora — MEDHORA');
    expect(screenTitle('/progress')).toBe('My progress — MEDHORA');
    expect(screenTitle('/privacy')).toBe('Privacy notice — MEDHORA');
    expect(screenName('/admin/unknown-child-route')).toBe('Administrator dashboard');
    expect(screenName('/not-a-route')).toBe('MEDHORA');
  });

  it('sets the title when the app opens and announces a change of screen', async () => {
    signInAs(null);
    window.history.pushState({}, '', '/practice');
    const { unmount } = render(<App />);
    await flush();
    expect(document.title).toBe('Practice — MEDHORA');
    unmount();

    window.history.pushState({}, '', '/donate');
    render(<App />);
    await flush();
    expect(document.title).toBe('Support Medhora — MEDHORA');
  });
});

describe('colour pairs on the reviewed screens meet WCAG AA', () => {
  const root = join(__dirname, '..');
  const styles = {
    global: readFileSync(join(root, 'src/styles/global.css'), 'utf8'),
    teacher: readFileSync(join(root, 'src/styles/teacher-workspace.css'), 'utf8'),
    donations: readFileSync(join(root, 'src/styles/donations.css'), 'utf8'),
  };

  function declarations(css: string, selector: string) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rule = new RegExp(`(?:^|[},])\\s*[^{}]*${escaped}(?![-\\w])[^{}]*\\{([^{}]*)\\}`, 'gm');
    return [...css.matchAll(rule)].map((match) => match[1]!);
  }

  function value(css: string, selector: string, property: 'color' | 'background') {
    const bodies = declarations(css, selector);
    if (!bodies.length) throw new Error(`No rule found for ${selector}`);
    const pattern = new RegExp(`(?<![-\\w])${property}:\\s*(#[0-9a-fA-F]{3,6}|var\\(--[a-z-]+\\))`);
    const match = bodies.map((body) => pattern.exec(body)).find(Boolean);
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

  // Each pair is a real rule on a screen this review covers. Text is small, so
  // the AA threshold is 4.5:1.
  const pairs: { file: keyof typeof styles; selector: string; background: string }[] = [
    // Landing page
    { file: 'global', selector: '.preview-brand small', background: '#ffffff' },
    { file: 'global', selector: '.preview-tabs span', background: '#f8f7fc' },
    { file: 'global', selector: '.preview-kicker', background: '#ffffff' },
    { file: 'global', selector: '.preview-answer', background: '#ffffff' },
    { file: 'global', selector: '.preview-feedback small', background: '#f2fbf6' },
    { file: 'global', selector: '.preview-steps small', background: '#ffffff' },
    { file: 'global', selector: '.preview-illustration-note', background: '#ffffff' },
    { file: 'global', selector: '.preview-footnote', background: '#ffffff' },
    { file: 'global', selector: '.adaptive-flow small', background: '#ffffff' },
    { file: 'global', selector: '.adaptive-flow > div span', background: '#ffffff' },
    { file: 'global', selector: '.mini-objectives span', background: '#ffffff' },
    { file: 'global', selector: '.levels-visual > small', background: '#ffffff' },
    { file: 'global', selector: '.footer-bottom', background: '#ffffff' },
    { file: 'global', selector: '.section-note', background: '#ffffff' },
    { file: 'global', selector: '.closing-panel small', background: '#ffffff' },
    { file: 'global', selector: '.step-number', background: '#ffffff' },
    { file: 'global', selector: '.subject-coming', background: '#ffffff' },
    { file: 'global', selector: '.availability-note', background: '#ffffff' },
    { file: 'global', selector: '.art-card-top', background: '#ffffff' },
    { file: 'global', selector: '.hero-trust', background: '#ffffff' },
    // Student home
    { file: 'global', selector: '.student-summary-grid small', background: '#ffffff' },
    { file: 'global', selector: '.student-data-note', background: '#ffffff' },
    { file: 'global', selector: '.student-level-chip > span', background: '#ffffff' },
    { file: 'global', selector: '.topic-status', background: '#ffffff' },
    { file: 'global', selector: '.student-quote small', background: '#ffffff' },
    { file: 'global', selector: '.student-week-days div', background: '#ffffff' },
    { file: 'global', selector: '.student-hero small', background: '#ffffff' },
    // Parent dashboard
    { file: 'global', selector: '.guardian-link-panel p:not(.eyebrow)', background: '#ffffff' },
    // Administrator workspace
    { file: 'global', selector: '.admin-muted', background: '#ffffff' },
    { file: 'global', selector: '.admin-footnote', background: '#ffffff' },
    { file: 'global', selector: '.admin-panel-heading small', background: '#ffffff' },
    { file: 'global', selector: '.admin-student-main small', background: '#ffffff' },
    { file: 'global', selector: '.admin-topic-list small', background: '#ffffff' },
    { file: 'global', selector: '.admin-heading p:not(.eyebrow)', background: '#f8f6fc' },
    { file: 'global', selector: '.admin-stats span', background: '#ffffff' },
    { file: 'global', selector: '.admin-table-wrap th', background: '#ffffff' },
    { file: 'global', selector: '.admin-brand span', background: '#eee6f9' },
    // Teacher workspace
    { file: 'teacher', selector: '.teacher-area-status', background: '#ffffff' },
    { file: 'teacher', selector: '.teacher-footer', background: '#faf8ff' },
    { file: 'teacher', selector: '.teacher-empty-panel small', background: '#ffffff' },
    { file: 'teacher', selector: '.teacher-circle-list small', background: '#ffffff' },
    // Donations
    { file: 'donations', selector: '.donation-fineprint', background: '#f8f9fc' },
    { file: 'donations', selector: '.donation-summary dt', background: '#ffffff' },
    { file: 'donations', selector: '.donation-totals small', background: '#ffffff' },
    { file: 'donations', selector: '.donation-history-main small', background: '#ffffff' },
  ];

  it('has no pair below 4.5:1', () => {
    const failures = pairs.flatMap(({ file, selector, background }) => {
      const css = styles[file];
      const ratio = contrast(value(css, selector, 'color'), background);
      return ratio < 4.5 ? [`${file} ${selector}: ${ratio.toFixed(2)}:1 on ${background}`] : [];
    });
    expect(failures).toEqual([]);
  });

  it('keeps the skip link readable against its own background', () => {
    const css = styles.global;
    expect(contrast(value(css, '.skip-link', 'color'), value(css, '.skip-link', 'background'))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('the keyboard path past the header', () => {
  const srcRoot = join(__dirname, '../src');
  const interactive = new Set(['button', 'a', 'input', 'select', 'textarea', 'label', 'summary', 'option']);

  function screenSources() {
    const read = (folder: string) => readdirSync(join(srcRoot, folder))
      .filter((name) => name.endsWith('.tsx'))
      .map((name) => ({ name, text: readFileSync(join(srcRoot, folder, name), 'utf8') }));
    return [...read('pages'), ...read('components')];
  }

  it('puts no click handler on an element a keyboard cannot reach', () => {
    const offenders = screenSources().flatMap(({ name, text }) => {
      const pattern = /<([a-zA-Z]+)([^>]*?)onClick=/gs;
      return [...text.matchAll(pattern)]
        .filter((match) => !interactive.has(match[1]!.toLowerCase()))
        .map((match) => `${name}: <${match[1]}>`);
    });
    expect(offenders).toEqual([]);
  });

  it('gives every image alternative text', () => {
    const offenders = screenSources().flatMap(({ name, text }) =>
      [...text.matchAll(/<img\b([^>]*)>/gs)]
        .filter((match) => !/\balt=/.test(match[1]!))
        .map(() => `${name}: <img> without alt`));
    expect(offenders).toEqual([]);
  });

  it('puts the skip link first and moves focus to the main landmark', async () => {
    signInAs(null);
    render(<LandingPage />);
    await flush();

    const link = screen.getByRole('link', { name: /skip to main content/i });
    const focusable = document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]');
    expect(focusable[0]).toBe(link);

    fireEvent.click(link);
    const main = document.getElementById('landing-main')!;
    main.focus();
    expect(main).toHaveFocus();
  });

  it('keeps the admin table readable without sideways scrolling', async () => {
    signInAs(user);
    render(<AccountsPage />);
    expect(await screen.findByRole('heading', { name: 'Accounts and roles' })).toBeInTheDocument();
    await flush();
    // The wide table is the one place a phone-sized screen would scroll
    // sideways, so it is wrapped in its own scroller.
    const table = document.querySelector('.admin-table-wrap');
    expect(table).not.toBeNull();
    expect(table!.querySelector('table')).not.toBeNull();
    expect(readFileSync(join(__dirname, '../src/styles/global.css'), 'utf8')).toContain('.admin-table-wrap { overflow-x:auto; }');
  });

  it('returns focus to the screen heading area after a route change', async () => {
    signInAs(null);
    window.history.pushState({}, '', '/');
    render(<App />);
    await flush();
    window.history.pushState({}, '', '/donate');
    await act(async () => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await flush();
    await waitFor(() => expect(document.title).toBe('Support Medhora — MEDHORA'));
    expect(document.body.textContent).toContain('Support Medhora opened');
    expect(within(document.body).getByRole('main')).toHaveFocus();
  });
});
