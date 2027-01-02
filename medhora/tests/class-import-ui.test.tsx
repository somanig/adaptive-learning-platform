import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import ClassRosterImport from '../src/components/ClassRosterImport';

// TASK-101. The teacher's screen: paste a list, get a code per learner, see who is
// still waiting. A refused file must say which line and add nothing.

const user = { getIdToken: vi.fn().mockResolvedValue('teacher-token') } as unknown as User;

const view = {
  classId: 'class-1',
  entries: [
    { id: 'roster-abc123', label: 'Comet', joinCode: 'ABC123', claimed: false },
    { id: 'roster-def456', label: 'Meteor', joinCode: 'DEF456', claimed: true },
  ],
  waiting: 1,
  joined: 1,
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

describe('the class list import', () => {
  it('lists the imported learners with their codes and who has joined', async () => {
    fetchMock.mockResolvedValue(jsonResponse(view));
    render(<ClassRosterImport user={user} classId="class-1" />);
    await waitFor(() => expect(screen.getByTestId('roster-entry-roster-abc123')).toBeTruthy());
    expect(screen.getByTestId('roster-entry-roster-abc123').textContent).toContain('ABC123');
    expect(screen.getByTestId('roster-entry-roster-def456').textContent).toContain('used');
    expect(screen.getAllByRole('status').some((node) => node.textContent?.includes('1 waiting · 1 joined'))).toBe(true);
  });

  it('sends the pasted list and re-renders the roster', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(view))
      .mockResolvedValueOnce(jsonResponse({ added: 1, view: { ...view, entries: [...view.entries, { id: 'roster-ghi789', label: 'Nova', joinCode: 'GHI789', claimed: false }] } }));
    render(<ClassRosterImport user={user} classId="class-1" />);
    await waitFor(() => expect(screen.getByTestId('roster-entry-roster-abc123')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Class list'), { target: { value: 'Nova' } });
    fireEvent.click(screen.getByRole('button', { name: /import list/i }));
    await waitFor(() => expect(screen.getByTestId('roster-entry-roster-ghi789')).toBeTruthy());
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toContain('/api/roster/import');
    expect(JSON.parse(String(init.body))).toEqual({ classId: 'class-1', csv: 'Nova' });
    expect(screen.getAllByRole('status').some((node) => node.textContent?.includes('Added 1 learner'))).toBe(true);
  });

  it('shows the line the server refused and keeps the text', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(view))
      .mockResolvedValueOnce(jsonResponse({ error: 'Line 2 looks like an address or a link. Use a class list, not contact details.' }, 400));
    render(<ClassRosterImport user={user} classId="class-1" />);
    await waitFor(() => expect(screen.getByTestId('roster-entry-roster-abc123')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Class list'), { target: { value: 'Comet\nsomeone@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /import list/i }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Line 2'));
    expect((screen.getByLabelText('Class list') as HTMLTextAreaElement).value).toContain('someone@example.com');
  });

  it('disables the button until something is pasted', async () => {
    fetchMock.mockResolvedValue(jsonResponse(view));
    render(<ClassRosterImport user={user} classId="class-1" />);
    await waitFor(() => expect(screen.getByRole('button', { name: /import list/i })).toBeTruthy());
    expect((screen.getByRole('button', { name: /import list/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows an empty state for a class with no imported learners', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ classId: 'class-1', entries: [], waiting: 0, joined: 0 }));
    render(<ClassRosterImport user={user} classId="class-1" />);
    await waitFor(() => expect(screen.getByText(/no imported learners yet/i)).toBeTruthy());
  });

  it('offers a retry when the list cannot be loaded', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Class not found.' }, 404));
    render(<ClassRosterImport user={user} classId="class-1" />);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Class not found'));
    expect(screen.getByRole('button', { name: /import list/i })).toBeTruthy();
  });
});
