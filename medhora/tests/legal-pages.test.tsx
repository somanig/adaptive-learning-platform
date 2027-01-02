import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import App from '../src/App';
import { GuardianDashboard } from '../src/components/GuardianDashboard';
import { StudentConsentGate } from '../src/components/StudentConsentGate';

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn().mockResolvedValue({}),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));

const user = { uid: 'guardian-1', getIdToken: vi.fn().mockResolvedValue('token') } as unknown as User;

function expectBothLinks(): void {
  const privacy = screen.getAllByRole('link', { name: /privacy notice/i });
  const terms = screen.getAllByRole('link', { name: /terms of use/i });
  expect(privacy.every((link) => link.getAttribute('href') === '/privacy')).toBe(true);
  expect(terms.every((link) => link.getAttribute('href') === '/terms')).toBe(true);
}

describe('privacy notice and terms of use pages', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/');
    vi.clearAllMocks();
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('serves the privacy notice at /privacy', () => {
    window.history.pushState({}, '', '/privacy');
    render(<App />);
    expect(screen.getByRole('heading', { name: 'MEDHORA Privacy Notice', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '2. What we collect' })).toBeInTheDocument();
    expect(screen.getByText(/Last updated: \d{4}-\d{2}-\d{2}/)).toBeInTheDocument();
    expectBothLinks();
  });

  it('serves the terms of use at /terms', () => {
    window.history.pushState({}, '', '/terms');
    render(<App />);
    expect(screen.getByRole('heading', { name: 'MEDHORA Terms and Conditions', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '15. Contact us' })).toBeInTheDocument();
    expect(screen.getByText(/governed by the laws of Singapore/i)).toBeInTheDocument();
    expectBothLinks();
  });

  it('links both documents on the sign-in screen', async () => {
    window.history.pushState({}, '', '/practice');
    vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
      if (typeof callback === 'function') (callback as (account: User | null) => void)(null);
      return vi.fn();
    });
    render(<App />);
    expect(await screen.findByRole('heading', { name: /welcome to medhora/i })).toBeInTheDocument();
    expectBothLinks();
  });

  it('links both documents on the consent screen a child sees', () => {
    render(<StudentConsentGate linkCode={null} checking={false} onRefresh={vi.fn()} onSignOut={vi.fn()} />);
    expectBothLinks();
  });

  it('links both documents on the parent screen, including the consent prompt', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      children: [{
        learnerId: 'child-1',
        fullName: 'Synthetic Child',
        primaryLevel: 4,
        mathsPathway: null,
        consentActive: false,
        scopes: [],
        linkedAt: '2026-12-31T00:00:00Z',
      }],
    }), { status: 200 })));
    render(<GuardianDashboard user={user} onSignOut={vi.fn()} />);
    await waitFor(() => expect(screen.getByText('Synthetic Child')).toBeInTheDocument());
    expect(screen.getByText(/progress details are off for this child/i)).toBeInTheDocument();
    expectBothLinks();
  });
});
