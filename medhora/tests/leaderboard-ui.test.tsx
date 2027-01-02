import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import LeaderboardPanel from '../src/components/LeaderboardPanel';

// TASK-119. The screen a child sees: the two gates explained in plain words, the
// board once both are cleared, and honest loading and error states.

const user = { getIdToken: vi.fn().mockResolvedValue('student-token') } as unknown as User;

const cleared = {
  scope: 'class',
  nickname: 'Comet',
  optedIn: true,
  rows: [
    { rank: 1, nickname: 'Meteor', streak: 4, isYou: false },
    { rank: 2, nickname: 'Comet', streak: 1, isYou: true },
  ],
  message: 'Streaks in your class. A streak grows on each day you practise.',
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function jsonResponse(body: unknown, status = 200) {
  return { ok: status < 400, status, json: async () => body } as unknown as Response;
}

describe('the class streak board', () => {
  it('shows the ranked streaks and marks the student', async () => {
    fetchMock.mockResolvedValue(jsonResponse(cleared));
    render(<LeaderboardPanel user={user} />);
    await waitFor(() => expect(screen.getByTestId('leaderboard-row-1')).toBeTruthy());
    expect(screen.getByTestId('leaderboard-row-1').textContent).toContain('Meteor');
    expect(screen.getByTestId('leaderboard-row-1').textContent).toContain('4');
    expect(screen.getByTestId('leaderboard-row-2').textContent).toContain('Comet (you)');
  });

  it('explains that a grown-up must switch sharing on, and shows no rows', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ...cleared, optedIn: false, rows: [], message: 'Your grown-up has to switch class sharing on before your streak shows.' }));
    render(<LeaderboardPanel user={user} />);
    await waitFor(() => expect(screen.getByText(/switch class sharing on/i)).toBeTruthy());
    expect(screen.queryByTestId('leaderboard-row-1')).toBeNull();
  });

  it('asks for a nickname and sends it to the server', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ...cleared, nickname: null, rows: [], message: 'Pick a nickname before you can join the board.' }))
      .mockResolvedValueOnce(jsonResponse(cleared));
    render(<LeaderboardPanel user={user} />);
    await waitFor(() => expect(screen.getByLabelText('Your nickname')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Your nickname'), { target: { value: 'Blue Comet' } });
    fireEvent.click(screen.getByRole('button', { name: /save nickname/i }));
    await waitFor(() => expect(screen.getByTestId('leaderboard-row-1')).toBeTruthy());
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toContain('/api/leaderboard/nickname');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ nickname: 'Blue Comet' });
  });

  it('will not submit a nickname shorter than three characters', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ...cleared, nickname: null, rows: [] }));
    render(<LeaderboardPanel user={user} />);
    await waitFor(() => expect(screen.getByLabelText('Your nickname')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Your nickname'), { target: { value: 'ab' } });
    expect((screen.getByRole('button', { name: /save nickname/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows the server message when a nickname is refused', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ...cleared, nickname: null, rows: [] }))
      .mockResolvedValueOnce(jsonResponse({ error: 'That nickname is already taken. Try another one.' }, 400));
    render(<LeaderboardPanel user={user} />);
    await waitFor(() => expect(screen.getByLabelText('Your nickname')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Your nickname'), { target: { value: 'Comet' } });
    fireEvent.click(screen.getByRole('button', { name: /save nickname/i }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('already taken'));
  });

  it('tells a student with no class to join one', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ...cleared, scope: 'none', rows: [], message: 'Your class leaderboard opens once you join a class.' }));
    render(<LeaderboardPanel user={user} />);
    await waitFor(() => expect(screen.getByText(/join a class with a join code/i)).toBeTruthy());
  });

  it('offers a retry when the board cannot be loaded', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'A student profile is required for the class leaderboard.' }, 403));
    render(<LeaderboardPanel user={user} />);
    await waitFor(() => expect(screen.getByText(/class streak board/i)).toBeTruthy());
    expect(screen.getByRole('alert').textContent).toContain('student profile');
    expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
  });

  it('promises only a nickname and a streak are shown', async () => {
    fetchMock.mockResolvedValue(jsonResponse(cleared));
    render(<LeaderboardPanel user={user} />);
    await waitFor(() => expect(screen.getByTestId('leaderboard-row-1')).toBeTruthy());
    expect(screen.getByText(/only your nickname and your streak are shown/i)).toBeTruthy();
  });
});
