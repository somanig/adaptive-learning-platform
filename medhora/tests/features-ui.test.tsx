import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import PracticePage from '../src/pages/PracticePage';

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));

const user = {
  displayName: 'Sample Learner',
  email: 'learner@example.test',
  getIdToken: vi.fn().mockResolvedValue('valid-token'),
} as unknown as User;

const profileData = {
  persona: 'student',
  fullName: 'Sample Learner',
  age: 11,
  primaryLevel: 4,
  mathsPathway: null,
  practiseAsStudent: true,
};

const summaryData = {
  attempts: 0, correct: 0, incorrect: 0, topicsPractised: 0,
  activityDaysLast7: 0, activityDatesLast7: [], lastActive: null,
  recentAttempts: [], accuracyByTopic: [],
};

function response(body: unknown) {
  return { ok: true, status: 200, json: async () => body } as Response;
}

function routedFetch(input: RequestInfo | URL) {
  const url = String(input);
  if (url.includes('/api/me/access')) {
    return Promise.resolve(response({
      isAdmin: false, persona: 'student', canSwitchPersona: false,
      canPractise: true, consent: true, email: null, coins: 4,
    }));
  }
  if (url.includes('/api/learning/materials')) {
    return Promise.resolve(response({
      level: 4,
      pathway: null,
      methods: [{ method: 'worked', label: 'Step by step', blurb: 'See the working in steps after every answer.' }],
      lessons: [{
        id: 'vid-p4-fractions', level: 4, objectiveCode: 'P4-FR-01',
        title: 'Fractions of a whole', provider: 'Khan Academy',
        url: 'https://www.khanacademy.org/math/cc-4th-grade-math/cc-4th-fractions-topic',
        minutes: 8, blurb: 'See how a fraction names equal parts of one whole.',
      }],
      examples: [{ id: 'wk-p4-frac', level: 4, objectiveCode: 'P4-FR-01', title: 'A fraction of a set', prompt: 'What is 3/4 of 20?', steps: ['Share 20 into 4 equal groups.'] }],
    }));
  }
  if (url.includes('/api/rewards')) {
    return Promise.resolve(response({
      coins: 4,
      calmMinutesThisWeek: 2,
      pets: [{ id: 'pet-lumi', name: 'Lumi the cat', emoji: '🐱', price: 6, blurb: 'A calm companion.', owned: false }],
    }));
  }
  if (url.includes('/api/study')) {
    return Promise.resolve(response({
      code: 'ABC234', maxFriends: 5, friends: [], incoming: [], outgoing: [], rooms: [],
    }));
  }
  if (url.includes('/api/updates')) return Promise.resolve(response({ canPost: false, updates: [] }));
  if (url.includes('/api/me/profile')) return Promise.resolve(response({ profile: profileData }));
  if (url.includes('/api/me/summary')) return Promise.resolve(response(summaryData));
  return Promise.resolve(response({}));
}

async function renderShell() {
  render(<PracticePage />);
  return screen.findByRole('complementary', { name: 'Main navigation' });
}

describe('the wider learning workspaces inside the student shell', () => {
  beforeEach(() => {
    vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
      (callback as (next: User | null) => void)(user);
      return () => {};
    });
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
    vi.stubGlobal('fetch', vi.fn(routedFetch));
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('shows level-matched videos, worked examples and the practice methods', async () => {
    const navigation = await renderShell();
    fireEvent.click(within(navigation).getByRole('button', { name: 'Videos' }));
    expect(await screen.findByRole('heading', { name: 'Teaching videos' })).toBeInTheDocument();
    expect(await screen.findByText('Fractions of a whole')).toBeInTheDocument();
    expect(screen.getByText('Khan Academy')).toBeInTheDocument();
    expect(screen.getByText('Step by step')).toBeInTheDocument();
    expect(screen.getByText('A fraction of a set')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open the video/i })).toHaveAttribute(
      'href',
      'https://www.khanacademy.org/math/cc-4th-grade-math/cc-4th-fractions-topic',
    );
  });

  it('opens the chill corner timer, the pet shop and the study circle', async () => {
    const navigation = await renderShell();

    fireEvent.click(within(navigation).getByRole('button', { name: 'Chill corner' }));
    expect(await screen.findByRole('heading', { name: 'Chill corner' })).toBeInTheDocument();
    expect(await screen.findByText(/calm minutes this week/i)).toBeInTheDocument();

    fireEvent.click(within(navigation).getByRole('button', { name: 'Pet shop' }));
    expect(await screen.findByRole('heading', { name: 'Pet shop' })).toBeInTheDocument();
    expect(await screen.findByText('Lumi the cat')).toBeInTheDocument();

    fireEvent.click(within(navigation).getByRole('button', { name: 'Study circle' }));
    expect(await screen.findByRole('heading', { name: 'Study circle' })).toBeInTheDocument();
    expect(await screen.findByLabelText('Your friend code')).toHaveValue('ABC234');
    expect(screen.getByText(/of 5 friends/i)).toBeInTheDocument();
  });

  it('opens the tutor and the updates panel', async () => {
    await renderShell();
    fireEvent.click(await screen.findByRole('button', { name: /open tutor/i }));
    expect(await screen.findByLabelText(/question/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /close tutor/i }));

    fireEvent.click(screen.getByRole('button', { name: 'Updates' }));
    expect(await screen.findByText(/nothing new right now/i)).toBeInTheDocument();
  });
});
