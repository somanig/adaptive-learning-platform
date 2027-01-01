import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { StudentConsentGate } from '../src/components/StudentConsentGate';
import { GuardianDashboard } from '../src/components/GuardianDashboard';

const mockUser = {
  uid: 'guardian-1',
  getIdToken: vi.fn().mockResolvedValue('mock-token'),
} as unknown as User;

describe('StudentConsentGate', () => {
  it('renders the link code and refresh button', () => {
    const onRefresh = vi.fn();
    const onSignOut = vi.fn();
    render(<StudentConsentGate linkCode="A3K9P2" checking={false} onRefresh={onRefresh} onSignOut={onSignOut} />);
    expect(screen.getByTestId('student-link-code').textContent).toBe('A3K9P2');
    fireEvent.click(screen.getByRole('button', { name: /check consent status/i }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('GuardianDashboard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('links a child, toggles consent, exports, and deletes data', async () => {
    const fetchMock = vi.fn()
      // Initial children list
      .mockResolvedValueOnce(new Response(JSON.stringify({ children: [] }), { status: 200 }))
      // Link child
      .mockResolvedValueOnce(new Response(JSON.stringify({ linked: true, learnerId: 'child-1' }), { status: 200 }))
      // Reload children after link
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            children: [
              {
                learnerId: 'child-1',
                fullName: 'Synthetic Child',
                primaryLevel: 4,
                mathsPathway: null,
                consentActive: false,
                scopes: [],
                linkedAt: '2026-12-31T00:00:00Z',
              },
            ],
          }),
          { status: 200 },
        ),
      )
      // Give consent
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true, learnerId: 'child-1', scope: 'all', granted: true }), { status: 200 }))
      // Reload children after consent
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            children: [
              {
                learnerId: 'child-1',
                fullName: 'Synthetic Child',
                primaryLevel: 4,
                mathsPathway: null,
                consentActive: true,
                scopes: ['all'],
                linkedAt: '2026-12-31T00:00:00Z',
              },
            ],
          }),
          { status: 200 },
        ),
      )
      // Parent learning summary after analytics consent
      .mockResolvedValueOnce(new Response(JSON.stringify({
        attempts: 8,
        correct: 6,
        incorrect: 2,
        topicsPractised: 3,
        lastActive: '2026-12-31 10:00:00',
        activityDaysLast7: 2,
        activityByDay: [{ day: '2026-12-30', attempts: 3 }, { day: '2026-12-31', attempts: 5 }],
        topicBreakdown: [{ topic: 'Fractions', attempts: 4, correct: 3, incorrect: 1, accuracy: 75, lastAttemptAt: '2026-12-31 10:00:00' }],
        recentActivity: [{ attemptId: 'attempt-1', topic: 'Fractions', outcome: 'correct', createdAt: '2026-12-31 10:00:00' }],
        loginHistory: ['2026-12-31 09:00:00', '2026-12-30 08:00:00'],
        topicWindowDays: 30,
      }), { status: 200 }))
      // Export data
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            requestId: 'req-1',
            status: 'done',
            exportedAt: '2026-12-31T00:00:00Z',
            profile: { uid: 'child-1' },
            attempts: [],
            links: [],
            consents: [],
          }),
          { status: 200 },
        ),
      )
      // Delete data
      .mockResolvedValueOnce(new Response(JSON.stringify({ requestId: 'req-2', status: 'done', deleted: true }), { status: 200 }))
      // Reload children after delete
      .mockResolvedValueOnce(new Response(JSON.stringify({ children: [] }), { status: 200 }));

    vi.stubGlobal('fetch', fetchMock);

    render(<GuardianDashboard user={mockUser} onSignOut={vi.fn()} />);

    await waitFor(() => expect(screen.getByText(/your family learning space starts here/i)).toBeTruthy());

    fireEvent.change(screen.getByPlaceholderText(/enter 6-character child code/i), { target: { value: 'A3K9P2' } });
    fireEvent.click(screen.getByRole('button', { name: /link child/i }));

    await waitFor(() => expect(screen.getByText('Synthetic Child')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /enable practice & insights/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /withdraw consent/i })).toBeTruthy());
    expect(screen.getByText('Topic understanding evidence')).toBeInTheDocument();
    expect(screen.getByText('75% correct')).toBeInTheDocument();
    expect(screen.getByText('Recent learning activity')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /weekly activity/i }));
    expect(screen.getByText('Weekly learning report')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /login history/i }));
    expect(screen.getByText('Recent sign-in activity')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /export data/i }));
    await waitFor(() => expect(screen.getByLabelText(/exported child data/i)).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /delete data/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirm delete/i }));
    await waitFor(() => expect(screen.getByText(/child data deleted/i)).toBeTruthy());
  });
});
