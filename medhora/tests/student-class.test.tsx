import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { User } from 'firebase/auth';
import StudentClassPage from '../src/components/StudentClassPage';

const user = {
  uid: 'synthetic-student-1',
  getIdToken: vi.fn().mockResolvedValue('synthetic-token'),
} as unknown as User;

function json(data: unknown, status = 200) {
  return { ok: status < 300, status, json: async () => data } as Response;
}

describe('student class page', () => {
  it('joins a class with a code and can leave it again', async () => {
    let classes: { id: string; name: string; joinedAt: string }[] = [];
    const calls: { url: string; method: string; body?: string }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, method: init?.method ?? 'GET', body: init?.body as string | undefined });
      if (url.endsWith('/api/classes/mine')) return json({ classes });
      if (url.endsWith('/api/classes/join')) {
        classes = [{ id: 'class-1', name: 'Primary 4 Mathematics', joinedAt: '2027-01-01 10:00:00' }];
        return json({ class: { id: 'class-1', name: 'Primary 4 Mathematics' }, joined: true, duplicate: false });
      }
      if (url.endsWith('/api/classes/leave')) {
        classes = [];
        return json({ left: true });
      }
      return json({});
    }));

    render(<StudentClassPage user={user} />);

    expect(await screen.findByText(/no class yet/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/join code/i), { target: { value: 'abc123' } });
    fireEvent.click(screen.getByRole('button', { name: /join class/i }));

    expect(await screen.findByText(/you joined Primary 4 Mathematics/i)).toBeInTheDocument();
    expect(await screen.findByText('Primary 4 Mathematics')).toBeInTheDocument();
    expect(calls.some((call) => call.url.endsWith('/api/classes/join') && call.body?.includes('ABC123'))).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /leave class/i }));
    expect(await screen.findByText(/you left the class/i)).toBeInTheDocument();
    expect(await screen.findByText(/no class yet/i)).toBeInTheDocument();
  });

  it('shows the server message when joining fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/api/classes/mine')) return json({ classes: [] });
      return json({ error: 'That join code was not found. Check it with your teacher.' }, 404);
    }));
    render(<StudentClassPage user={user} />);
    fireEvent.change(await screen.findByLabelText(/join code/i), { target: { value: 'ZZZZZZ' } });
    fireEvent.click(screen.getByRole('button', { name: /join class/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/join code was not found/i);
  });
});
