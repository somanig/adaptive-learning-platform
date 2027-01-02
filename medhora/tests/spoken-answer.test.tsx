import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { onAuthStateChanged } from 'firebase/auth';
import type { Auth, User } from 'firebase/auth';
import axe from 'axe-core';
import { getFirebaseAuth } from '../src/lib/firebase';
import SpokenAnswerButton from '../src/components/SpokenAnswerButton';
import PracticePage from '../src/pages/PracticePage';
import {
  answerValue,
  readSpeechEvent,
  scoreSpokenAnswer,
  speechInputAvailable,
  type SpeechResultEvent,
} from '../src/lib/spokenAnswer';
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

type FakeVoice = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  abort: ReturnType<typeof vi.fn>;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

/** Stands in for the browser voice input, which jsdom does not have. */
function installVoiceInput(): FakeVoice[] {
  const made: FakeVoice[] = [];
  class FakeRecognition implements FakeVoice {
    lang = '';
    interimResults = false;
    continuous = false;
    maxAlternatives = 1;
    start = vi.fn();
    stop = vi.fn();
    abort = vi.fn();
    onresult: ((event: SpeechResultEvent) => void) | null = null;
    onerror: ((event: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    constructor() {
      made.push(this);
    }
  }
  vi.stubGlobal('SpeechRecognition', FakeRecognition);
  return made;
}

function say(voice: FakeVoice, transcript: string, isFinal = true) {
  act(() => {
    voice.onresult?.({ resultIndex: 0, results: { length: 1, 0: { isFinal, 0: { transcript } } } });
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
    if (typeof callback === 'function') (callback as (nextUser: User | null) => void)(user);
    return vi.fn();
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('reading a spoken answer on the device', () => {
  it('reads digits and number words', () => {
    expect(scoreSpokenAnswer('5', '5')).toEqual({ heard: '5', answer: '5', outcome: 'correct' });
    expect(scoreSpokenAnswer('five', '5').outcome).toBe('correct');
    expect(scoreSpokenAnswer('twenty five', '25')).toMatchObject({ answer: '25', outcome: 'correct' });
    expect(scoreSpokenAnswer('one hundred and five', '105').outcome).toBe('correct');
    expect(scoreSpokenAnswer('one thousand two hundred', '1200').outcome).toBe('correct');
    expect(scoreSpokenAnswer('minus three', '-3')).toMatchObject({ answer: '-3', outcome: 'correct' });
    expect(scoreSpokenAnswer('negative three point five', '-3.5').outcome).toBe('correct');
  });

  it('reads decimals as they are spoken', () => {
    expect(scoreSpokenAnswer('twelve point five', '12.50')).toMatchObject({ answer: '12.5', outcome: 'correct' });
    expect(scoreSpokenAnswer('nought point two five', '0.25').outcome).toBe('correct');
    expect(scoreSpokenAnswer('12.5', '12.50').outcome).toBe('correct');
  });

  it('reads fractions and mixed numbers', () => {
    expect(scoreSpokenAnswer('three quarters', '0.75')).toMatchObject({ answer: '3/4', outcome: 'correct' });
    expect(scoreSpokenAnswer('three quarters', '3/4').outcome).toBe('correct');
    expect(scoreSpokenAnswer('one half', '0.5')).toMatchObject({ answer: '1/2', outcome: 'correct' });
    expect(scoreSpokenAnswer('three over four', '0.75').outcome).toBe('correct');
    expect(scoreSpokenAnswer('one and a half', '1.5')).toMatchObject({ answer: '1.5', outcome: 'correct' });
    expect(scoreSpokenAnswer('6/8', '0.75').outcome).toBe('correct');
  });

  it('takes the reading of a spoken percentage that the question wants', () => {
    expect(scoreSpokenAnswer('twenty five percent', '0.25')).toMatchObject({ answer: '0.25', outcome: 'correct' });
    expect(scoreSpokenAnswer('twenty five percent', '25')).toMatchObject({ answer: '25', outcome: 'correct' });
  });

  it('scores a different number as not matching yet', () => {
    expect(scoreSpokenAnswer('four', '5')).toEqual({ heard: 'four', answer: '4', outcome: 'incorrect' });
  });

  it('says plainly when no number was heard', () => {
    expect(scoreSpokenAnswer('I do not know', '5')).toEqual({ heard: 'I do not know', answer: null, outcome: 'unclear' });
    expect(scoreSpokenAnswer('   ', '5')).toMatchObject({ answer: null, outcome: 'unclear' });
  });

  it('reads an answer string as a number', () => {
    expect(answerValue('12.50')).toBe(12.5);
    expect(answerValue('3/4')).toBe(0.75);
    expect(answerValue(' 1,000 ')).toBe(1000);
    expect(answerValue('twenty')).toBeNull();
    expect(answerValue('3/0')).toBeNull();
  });

  it('collects the finished and in-progress words of one result', () => {
    const heard = readSpeechEvent({
      resultIndex: 0,
      results: { length: 2, 0: { isFinal: true, 0: { transcript: 'twenty' } }, 1: { isFinal: false, 0: { transcript: 'five' } } },
    });
    expect(heard).toEqual({ final: 'twenty', interim: 'five' });
  });
});

describe('saying an answer on the practice screen', () => {
  it('keeps the typed answer as the fallback when the browser has no voice input', () => {
    const onAnswer = vi.fn();
    render(<SpokenAnswerButton expectedAnswer="5" onAnswer={onAnswer} />);
    expect(speechInputAvailable()).toBe(false);
    expect(screen.queryByRole('button', { name: /say my answer/i })).toBeNull();
    expect(screen.getByText(/type the answer in the box instead/i)).toBeInTheDocument();
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('listens, scores what it heard and hands the number to the practice box', () => {
    const made = installVoiceInput();
    const onAnswer = vi.fn();
    render(<SpokenAnswerButton expectedAnswer="5" onAnswer={onAnswer} />);

    const button = screen.getByRole('button', { name: /say my answer/i });
    fireEvent.click(button);

    const voice = made[0]!;
    expect(voice.start).toHaveBeenCalledTimes(1);
    expect(voice.lang).toBe('en-SG');
    expect(voice.interimResults).toBe(true);
    expect(screen.getByRole('button', { name: /stop and score my answer/i })).toHaveAttribute('aria-pressed', 'true');

    say(voice, 'five', false);
    expect(screen.getByText(/hearing “five”/i)).toBeInTheDocument();

    say(voice, 'five');
    expect(onAnswer).toHaveBeenCalledWith('5');
    expect(screen.getByText(/i heard “five”/i)).toBeInTheDocument();
    expect(screen.getByText(/matches/i)).toBeInTheDocument();
  });

  it('tells the child when the number heard does not match', () => {
    const made = installVoiceInput();
    const onAnswer = vi.fn();
    render(<SpokenAnswerButton expectedAnswer="5" onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole('button', { name: /say my answer/i }));
    say(made[0]!, 'four');
    expect(onAnswer).toHaveBeenCalledWith('4');
    expect(screen.getByText(/does not match yet/i)).toBeInTheDocument();
  });

  it('does not send a number when nothing was understood', () => {
    const made = installVoiceInput();
    const onAnswer = vi.fn();
    render(<SpokenAnswerButton expectedAnswer="5" onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole('button', { name: /say my answer/i }));
    say(made[0]!, 'I do not know');
    expect(onAnswer).not.toHaveBeenCalled();
    expect(screen.getByText(/could not hear a number/i)).toBeInTheDocument();
  });

  it('falls back to typing when the microphone is blocked', () => {
    const made = installVoiceInput();
    render(<SpokenAnswerButton expectedAnswer="5" onAnswer={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /say my answer/i }));
    act(() => {
      made[0]!.onerror?.({ error: 'not-allowed' });
    });
    expect(screen.getByText(/microphone is blocked/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /say my answer/i })).toHaveAttribute('aria-pressed', 'false');
  });

  it('stops listening when the child leaves the question', () => {
    const made = installVoiceInput();
    const { unmount } = render(<SpokenAnswerButton expectedAnswer="5" onAnswer={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /say my answer/i }));
    unmount();
    expect(made[0]!.abort).toHaveBeenCalled();
  });

  it('has no accessibility violations while waiting for an answer', async () => {
    installVoiceInput();
    render(<main><SpokenAnswerButton expectedAnswer="5" onAnswer={vi.fn()} /></main>);
    const results = await axe.run(document.body, {
      resultTypes: ['violations'],
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });
});

describe('a spoken answer is scored by the practice check', () => {
  function practiceServer() {
    return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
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
      if (url.includes('/api/practice/answer')) {
        void init;
        return json({ outcome: 'correct', correctAnswer: '5', steps: question.steps, pointsAwarded: 2, tries: 1 });
      }
      return json({});
    });
  }

  async function openQuestion() {
    fireEvent.click(await screen.findByRole('button', { name: 'Practice' }));
    await flush();
    fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'Algebra' } });
    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));
    expect(await screen.findByRole('heading', { name: 'What is 2 + 3?' })).toBeInTheDocument();
  }

  it('sends the number that was said and shows the result', async () => {
    const made = installVoiceInput();
    const fetchMock = practiceServer();
    vi.stubGlobal('fetch', fetchMock);
    render(<PracticePage />);
    await openQuestion();

    fireEvent.click(screen.getByRole('button', { name: /say my answer/i }));
    say(made[0]!, 'five');
    await flush();

    const sent = fetchMock.mock.calls
      .map(([input, init]) => ({ url: String(input), body: typeof init?.body === 'string' ? init.body : '' }))
      .filter((call) => call.url.includes('/api/practice/answer'));
    expect(sent).toHaveLength(1);
    expect(JSON.parse(sent[0]!.body).answer).toBe('5');
    expect(await screen.findByText('That is correct!')).toBeInTheDocument();
  });

  it('keeps the answer box as the way in when the browser has no voice input', async () => {
    vi.stubGlobal('fetch', practiceServer());
    render(<PracticePage />);
    await openQuestion();

    expect(screen.queryByRole('button', { name: /say my answer/i })).toBeNull();
    expect(screen.getByLabelText('Your answer')).toBeInTheDocument();
    expect(screen.getByText(/type the answer in the box instead/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /check my answer/i }));
    await flush();
    expect(await screen.findByText('That is correct!')).toBeInTheDocument();
  });
});
