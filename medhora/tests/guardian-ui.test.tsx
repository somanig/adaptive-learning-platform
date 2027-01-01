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
  it('explains the next step, shows the link code and offers a re-check', () => {
    const onRefresh = vi.fn();
    const onSignOut = vi.fn();
    render(<StudentConsentGate linkCode="A3K9P2" checking={false} onRefresh={onRefresh} onSignOut={onSignOut} />);
    expect(screen.getByRole('heading', { name: /ask a parent or guardian to link your account/i })).toBeInTheDocument();
    expect(screen.getByText(/practice stays paused until a parent or guardian links to your account/i)).toBeInTheDocument();
    expect(screen.getByTestId('student-link-code').textContent).toBe('A3K9P2');
    expect(screen.getByRole('button', { name: /check again/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /check again/i }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(onSignOut).not.toHaveBeenCalled();
  });

  it('says so in plain words when the consent check could not be read', () => {
    render(
      <StudentConsentGate
        linkCode={null}
        checking={false}
        problem="We could not check the consent setting just now."
        onRefresh={vi.fn()}
        onSignOut={vi.fn()}
      />,
    );
    expect(screen.getByTestId('consent-problem').textContent).toBe('We could not check the consent setting just now.');
    expect(screen.queryByTestId('student-link-code')).toBeNull();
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
        activityDaysLast28: 4,
        activityByDay: [{ day: '2026-12-30', attempts: 3 }, { day: '2026-12-31', attempts: 5 }],
        weeklyActivity: [
          { start: '2026-12-04', label: '3 weeks ago', attempts: 1, activeDays: 1 },
          { start: '2026-12-11', label: '2 weeks ago', attempts: 2, activeDays: 1 },
          { start: '2026-12-18', label: 'Last week', attempts: 3, activeDays: 1 },
          { start: '2026-12-25', label: 'This week', attempts: 4, activeDays: 2 },
        ],
        subjectBreakdown: [{ subject: 'mathematics', attempts: 4, correct: 3, incorrect: 1, topicsPractised: 1, accuracy: 75, lastAttemptAt: '2026-12-31 10:00:00' }],
        topicBreakdown: [{ subject: 'mathematics', strand: 'Number', topic: 'Fractions', attempts: 4, correct: 3, incorrect: 1, accuracy: 75, activeDays: 2, lastAttemptAt: '2026-12-31 10:00:00' }],
        recentActivity: [{ attemptId: 'attempt-1', subject: 'mathematics', topic: 'Fractions', outcome: 'correct', createdAt: '2026-12-31 10:00:00' }],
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

    fireEvent.click(screen.getByRole('button', { name: /turn on practice and progress details/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /withdraw consent/i })).toBeTruthy());
    expect(screen.getByText(/practice is on · progress details are on/i)).toBeInTheDocument();
    expect(screen.getByText('Mathematics')).toBeInTheDocument();
    expect(screen.getByText('Topic understanding evidence')).toBeInTheDocument();
    expect(screen.getByText('75% correct')).toBeInTheDocument();
    expect(screen.getByText('What to practise next')).toBeInTheDocument();
    expect(screen.getByText('Recent learning activity')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /weekly activity/i }));
    expect(screen.getByText('Weekly learning report')).toBeInTheDocument();
    expect(screen.getByText('More practice than last week')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /login history/i }));
    expect(screen.getByText('Recent sign-in activity')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /export data/i }));
    await waitFor(() => expect(screen.getByLabelText(/exported child data/i)).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /delete data/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirm delete/i }));
    await waitFor(() => expect(screen.getByText(/child data deleted/i)).toBeTruthy());
  });

  it('asks before withdrawing consent and sends nothing until the parent confirms', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/summary')) {
        return new Response(JSON.stringify({
          attempts: 2, correct: 2, incorrect: 0, topicsPractised: 1, lastActive: null,
          activityDaysLast7: 0, activityByDay: [], topicBreakdown: [], recentActivity: [],
          loginHistory: [], topicWindowDays: 30,
        }), { status: 200 });
      }
      if (url.includes('/api/guardian/children')) {
        return new Response(JSON.stringify({
          children: [{
            learnerId: 'child-1',
            fullName: 'Synthetic Child',
            primaryLevel: 4,
            mathsPathway: null,
            consentActive: true,
            scopes: ['all'],
            linkedAt: '2026-12-31T00:00:00Z',
          }],
        }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true, learnerId: 'child-1', scope: 'all', granted: false }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<GuardianDashboard user={mockUser} onSignOut={vi.fn()} />);
    await waitFor(() => expect(screen.getByText('Synthetic Child')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /withdraw consent/i }));
    expect(screen.getByRole('button', { name: /yes, stop practice/i })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/api/guardian/consent'))).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: /keep practice on/i }));
    expect(screen.queryByRole('button', { name: /yes, stop practice/i })).toBeNull();
    expect(screen.getByRole('button', { name: /withdraw consent/i })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/api/guardian/consent'))).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: /withdraw consent/i }));
    fireEvent.click(screen.getByRole('button', { name: /yes, stop practice/i }));
    await waitFor(() => expect(screen.getByText(/consent withdrawn/i)).toBeTruthy());
    const consentCalls = fetchMock.mock.calls.filter(([input]) => String(input).includes('/api/guardian/consent'));
    expect(consentCalls).toHaveLength(1);
    expect(String(consentCalls[0]![1]?.body)).toContain('"granted":false');
  });
});
