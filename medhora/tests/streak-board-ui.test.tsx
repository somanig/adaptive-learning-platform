import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { User } from 'firebase/auth';
import StreakBoard from '../src/components/StreakBoard';
import { GuardianDashboard } from '../src/components/GuardianDashboard';

const student = {
  uid: 'synthetic-student-1',
  getIdToken: vi.fn().mockResolvedValue('synthetic-token'),
} as unknown as User;

const guardian = {
  uid: 'synthetic-guardian-1',
  getIdToken: vi.fn().mockResolvedValue('synthetic-token'),
} as unknown as User;

function json(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  } as Response;
}

function boardPayload() {
  return {
    you: { optedIn: true, displayName: 'Sunny S.', streakDays: 3, rank: 2, onBoard: true },
    rows: [
      { rank: 1, displayName: 'Blue Bird', streakDays: 5, isYou: false },
      { rank: 2, displayName: 'Sunny S.', streakDays: 3, isYou: true },
      { rank: 2, displayName: 'Sunny Too', streakDays: 3, isYou: false },
      { rank: 4, displayName: 'Bouncy Ball', streakDays: 1, isYou: false },
    ],
    participants: 4,
    windowDays: 400,
  };
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('the streak board screen', () => {
  it('shows the child own streak, the rank and the board in order', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(boardPayload())));
    render(<StreakBoard user={student} onNavigate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: '3 days in a row' })).toBeInTheDocument();
    expect(screen.getByText('Rank 2')).toBeInTheDocument();
    expect(screen.getByText(/on the board as/i)).toBeInTheDocument();

    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent))).toEqual([
      ['1', 'Blue Bird', '5 days'],
      ['2', 'Sunny S. (you)', '3 days'],
      ['2', 'Sunny Too', '3 days'],
      ['4', 'Bouncy Ball', '1 day'],
    ]);
  });

  it('says a parent has to add the child when the board is not switched on for them', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({
      ...boardPayload(),
      you: { optedIn: false, displayName: null, streakDays: 2, rank: null, onBoard: false },
      rows: [],
      participants: 0,
    })));
    render(<StreakBoard user={student} onNavigate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: '2 days in a row' })).toBeInTheDocument();
    expect(screen.getByText(/only a parent can add you to the board/i)).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText(/no child has joined the board yet/i)).toBeInTheDocument();
  });

  it('says the child stays off the board while practice is paused', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({
      ...boardPayload(),
      you: { optedIn: true, displayName: 'Sunny S.', streakDays: 0, rank: null, onBoard: false },
      rows: [],
      participants: 0,
    })));
    render(<StreakBoard user={student} onNavigate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: '0 days in a row' })).toBeInTheDocument();
    expect(screen.getByText(/practice is paused, so you stay off the board/i)).toBeInTheDocument();
    expect(screen.queryByText(/^Rank \d+$/)).toBeNull();
  });

  it('offers a retry when the board cannot be read', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ error: 'The streak board is not switched on yet.' }, 503))
      .mockResolvedValueOnce(json(boardPayload()));
    vi.stubGlobal('fetch', fetchMock);
    render(<StreakBoard user={student} onNavigate={vi.fn()} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/streak board is not switched on yet/i);
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('keeps the board to names and days, with no points or scores on it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(boardPayload())));
    render(<StreakBoard user={student} onNavigate={vi.fn()} />);
    const table = await screen.findByRole('table');
    const text = table.textContent ?? '';
    expect(text).not.toMatch(/points/i);
    expect(text).not.toMatch(/grade|mark|accuracy|score/i);
    expect(text).toMatch(/Blue Bird/);
  });
});

describe('a parent choosing a display name', () => {
  function guardianServer() {
    const state = {
      optedIn: false,
      displayName: null as string | null,
      calls: [] as { url: string; body: Record<string, unknown> }[],
    };

    const handler = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : {};
      if (url.endsWith('/api/guardian/children')) {
        return json({
          children: [{
            learnerId: 'synthetic-child-1',
            fullName: 'Synthetic Child',
            primaryLevel: 4,
            mathsPathway: null,
            consentActive: true,
            scopes: ['practice'],
            leaderboard: { optedIn: state.optedIn, displayName: state.displayName },
            linkedAt: '2027-01-01T09:00:00Z',
          }],
        });
      }
      if (url.endsWith('/api/guardian/leaderboard')) {
        state.calls.push({ url, body });
        const name = String(body.displayName ?? '').trim();
        if (body.optedIn === true && (name.includes('@') || name.length < 2)) {
          return json({ error: 'Leave email addresses out of a display name.' }, 400);
        }
        state.optedIn = body.optedIn === true;
        state.displayName = state.optedIn ? name : null;
        return json({ ok: true, learnerId: body.learnerId, optedIn: state.optedIn, displayName: state.displayName });
      }
      return json({});
    });

    return { handler, state };
  }

  it('adds a child to the board with the name the parent typed, then takes them off again', async () => {
    const server = guardianServer();
    vi.stubGlobal('fetch', server.handler);
    render(<GuardianDashboard user={guardian} onSignOut={vi.fn()} />);

    const nameField = await screen.findByLabelText(/display name on the board/i);
    fireEvent.change(nameField, { target: { value: 'Sunny S.' } });
    fireEvent.click(screen.getByRole('button', { name: /show on the streak board/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/on the streak board as "Sunny S\."/i);
    expect(server.state.calls[0]!.body).toEqual({
      learnerId: 'synthetic-child-1', optedIn: true, displayName: 'Sunny S.',
    });
    expect(await screen.findByText(/on the board as “Sunny S\.”/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save display name/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /take off the board/i }));
    await waitFor(() => expect(server.state.calls[1]!.body).toEqual({ learnerId: 'synthetic-child-1', optedIn: false }));
    expect(await screen.findByRole('button', { name: /show on the streak board/i })).toBeInTheDocument();
  });

  it('shows the reason from the server when a name cannot go on the board', async () => {
    const server = guardianServer();
    vi.stubGlobal('fetch', server.handler);
    render(<GuardianDashboard user={guardian} onSignOut={vi.fn()} />);

    const nameField = await screen.findByLabelText(/display name on the board/i);
    fireEvent.change(nameField, { target: { value: 'sunny@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /show on the streak board/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/leave email addresses out of a display name/i);
    expect(server.state.optedIn).toBe(false);
  });

  it('tells the parent the board shows days only, never marks or answers', async () => {
    const server = guardianServer();
    vi.stubGlobal('fetch', server.handler);
    render(<GuardianDashboard user={guardian} onSignOut={vi.fn()} />);

    const nameField = await screen.findByLabelText(/display name on the board/i);
    const panel = nameField.closest('.guardian-board') as HTMLElement;
    expect(panel.textContent).toMatch(/days in a row/i);
    expect(panel.textContent).toMatch(/never shows scores, marks, answers or contact details/i);
    expect(nameField).toHaveAttribute('maxLength', '20');
  });
});
