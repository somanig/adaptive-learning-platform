import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { onAuthStateChanged } from 'firebase/auth';
import type { Auth, User } from 'firebase/auth';
import axe from 'axe-core';
import { getFirebaseAuth } from '../src/lib/firebase';
import ReadAloudButton from '../src/components/ReadAloudButton';
import TextSizeControl from '../src/components/TextSizeControl';
import PracticePage from '../src/pages/PracticePage';
import { TEXT_SIZE_KEY, applyTextSize, readStoredTextSize } from '../src/lib/textSize';
import p6 from '../data/curriculum-p6.json';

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

async function flush() {
  await act(async () => {
    for (let index = 0; index < 25; index += 1) await Promise.resolve();
  });
}

type Utterance = { text: string; lang: string; rate: number; onend: (() => void) | null; onerror: (() => void) | null };

/** A stand-in for the browser voice, which jsdom does not have. */
function installVoice() {
  const spoken: Utterance[] = [];
  class FakeUtterance implements Utterance {
    text: string;
    lang = '';
    rate = 1;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(text: string) {
      this.text = text;
      spoken.push(this);
    }
  }
  const synth = { speak: vi.fn(), cancel: vi.fn(), speaking: false };
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  vi.stubGlobal('speechSynthesis', synth);
  return { synth, spoken };
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  delete document.documentElement.dataset.textSize;
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
    if (typeof callback === 'function') (callback as (nextUser: User | null) => void)(user);
    return vi.fn();
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.textSize;
});

describe('text size', () => {
  it('offers three sizes and starts on normal', () => {
    render(<TextSizeControl />);
    const group = screen.getByRole('group', { name: 'Text size' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Normal text' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Large text' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Extra large text' })).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.dataset.textSize).toBe('normal');
  });

  it('applies, announces and remembers the choice', () => {
    render(<TextSizeControl />);
    const large = screen.getByRole('button', { name: 'Large text' });
    fireEvent.click(large);

    expect(document.documentElement.dataset.textSize).toBe('large');
    expect(window.localStorage.getItem(TEXT_SIZE_KEY)).toBe('large');
    expect(large).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Normal text' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Large text on')).toBeInTheDocument();
  });

  it('starts from the remembered size next time, and ignores a bad stored value', () => {
    window.localStorage.setItem(TEXT_SIZE_KEY, 'xlarge');
    expect(readStoredTextSize()).toBe('xlarge');
    const { unmount } = render(<TextSizeControl />);
    expect(screen.getByRole('button', { name: 'Extra large text' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.dataset.textSize).toBe('xlarge');
    unmount();

    window.localStorage.setItem(TEXT_SIZE_KEY, 'enormous');
    expect(readStoredTextSize()).toBe('normal');
    applyTextSize('normal');
    expect(document.documentElement.dataset.textSize).toBe('normal');
  });

  it('can be changed from the keyboard', () => {
    render(<TextSizeControl />);
    const extraLarge = screen.getByRole('button', { name: 'Extra large text' });
    extraLarge.focus();
    expect(extraLarge).toHaveFocus();
    fireEvent.keyDown(extraLarge, { key: 'Enter' });
    fireEvent.click(extraLarge);
    expect(document.documentElement.dataset.textSize).toBe('xlarge');
    expect(screen.getByText('Extra large text on')).toBeInTheDocument();
  });
});

describe('read aloud', () => {
  it('is not offered when the browser has no voice', () => {
    render(<ReadAloudButton text="What is 2 + 3?" />);
    expect(screen.queryByRole('button', { name: /read aloud/i })).toBeNull();
  });

  it('reads the text, then stops when asked', () => {
    const { synth, spoken } = installVoice();
    render(<ReadAloudButton text="What is 2 + 3?" />);

    const button = screen.getByRole('button', { name: /read aloud/i });
    fireEvent.click(button);

    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(spoken[0]?.text).toBe('What is 2 + 3?');
    expect(spoken[0]?.lang).toBe('en-SG');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /stop reading/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /stop reading/i }));
    expect(synth.cancel).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /read aloud/i })).toHaveAttribute('aria-pressed', 'false');
  });

  it('returns to the start label when the reading finishes on its own', () => {
    const { spoken } = installVoice();
    render(<ReadAloudButton text="What is 2 + 3?" />);
    fireEvent.click(screen.getByRole('button', { name: /read aloud/i }));

    act(() => spoken[0]?.onend?.());
    expect(screen.getByRole('button', { name: /read aloud/i })).toBeInTheDocument();
  });

  it('stops speaking when the child leaves the screen', () => {
    const { synth } = installVoice();
    const { unmount } = render(<ReadAloudButton text="What is 2 + 3?" />);
    fireEvent.click(screen.getByRole('button', { name: /read aloud/i }));
    synth.cancel.mockClear();
    unmount();
    expect(synth.cancel).toHaveBeenCalled();
  });

  it('has no text to read when the question is empty', () => {
    installVoice();
    render(<ReadAloudButton text="   " />);
    expect(screen.queryByRole('button', { name: /read aloud/i })).toBeNull();
  });
});

describe('the practice question can be heard and enlarged', () => {
  function practiceServer() {
    return vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/me/profile')) return json({ profile });
      if (url.includes('/api/me/consent-status')) return json({ active: true, linked: true, linkCode: null, scopes: ['all'] });
      if (url.includes('/api/me/summary')) {
        return json({
          attempts: 0, correct: 0, incorrect: 0, topicsPractised: 0, activityDaysLast7: 0,
          activityDatesLast7: [], lastActive: null, points: 0, streakDays: 0, recentAttempts: [], accuracyByTopic: [],
        });
      }
      if (url.includes('/api/me/curriculum')) return json({ rows: p6 });
      if (url.includes('/api/practice/next')) return json({ attemptId: 'attempt-1', curriculumTitle: 'Algebra', question });
      return json({});
    });
  }

  it('reads the question that is on screen and shows the size control', async () => {
    const { synth, spoken } = installVoice();
    vi.stubGlobal('fetch', practiceServer());
    render(<PracticePage />);
    expect(await screen.findByRole('group', { name: 'Text size' })).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: 'Practice' }));
    await flush();
    fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'Algebra' } });
    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));

    expect(await screen.findByRole('heading', { name: 'What is 2 + 3?' })).toBeInTheDocument();
    const readAloud = screen.getByRole('button', { name: /read aloud/i });
    fireEvent.click(readAloud);
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(spoken[0]?.text).toBe('What is 2 + 3?');
  });

  it('keeps the enlarged page free of accessibility violations', async () => {
    installVoice();
    vi.stubGlobal('fetch', practiceServer());
    window.localStorage.setItem(TEXT_SIZE_KEY, 'xlarge');
    render(<PracticePage />);
    expect(await screen.findByRole('group', { name: 'Text size' })).toBeInTheDocument();
    const results = await axe.run(document.body, {
      resultTypes: ['violations'],
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });
});
