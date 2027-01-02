import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import AdminUsagePanel from '../src/components/AdminUsagePanel';

// TASK-084. The panel an administrator reads: real percentages, a trend line
// with no budget, a table that will not count, and a failed request.

const user = { getIdToken: vi.fn().mockResolvedValue('admin-token') } as unknown as User;

const report = {
  weekStart: '2027-01-04T00:00:00.000Z',
  weekEnd: '2027-01-11T00:00:00.000Z',
  generatedAt: '2027-01-06T09:00:00.000Z',
  lines: [
    { counter: 'practice_answers', label: 'Practice answers recorded', used: 120, limit: 100, percent: 120 },
    { counter: 'tutor_hints', label: 'Tutor hints requested', used: 4, limit: 100, percent: 4 },
    { counter: 'story_reads', label: 'Story sessions touched', used: 7, limit: null, percent: null, note: 'No weekly budget set, so this is a trend only.' },
    { counter: 'doubts', label: 'Doubts sent to reviewers', used: null, limit: 500, percent: null, note: 'Not counted yet: the table is not available.' },
  ],
  providerQuotas: [{ name: 'Cloudflare Workers', quota: '100,000 requests per day', where: 'Cloudflare dashboard' }],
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

describe('the weekly usage panel', () => {
  it('shows each activity with its count, budget and percentage', async () => {
    fetchMock.mockResolvedValue(jsonResponse(report));
    render(<AdminUsagePanel user={user} />);
    await waitFor(() => expect(screen.getByTestId('usage-practice_answers')).toBeTruthy());
    const row = screen.getByTestId('usage-practice_answers');
    expect(row.textContent).toContain('Practice answers recorded');
    expect(row.textContent).toContain('120');
    expect(row.textContent).toContain('100');
    expect(row.textContent).toContain('120%');
    expect(screen.getByTestId('usage-tutor_hints').textContent).toContain('4%');
    // A wide table sits in the shared scroller so the page never scrolls sideways
    // at 200% zoom (WCAG 1.4.10). The browser test proves it; this keeps it true.
    expect(document.querySelector('.admin-table-wrap table')).toBeTruthy();
  });

  it('tells the truth about a trend line and about a counter it cannot read', async () => {
    fetchMock.mockResolvedValue(jsonResponse(report));
    render(<AdminUsagePanel user={user} />);
    await waitFor(() => expect(screen.getByTestId('usage-story_reads')).toBeTruthy());
    expect(screen.getByTestId('usage-story_reads').textContent).toContain('trend only');
    expect(screen.getByTestId('usage-doubts').textContent).toContain('not counted');
  });

  it('shows the week and where the provider usage lives', async () => {
    fetchMock.mockResolvedValue(jsonResponse(report));
    render(<AdminUsagePanel user={user} />);
    await waitFor(() => expect(screen.getByTestId('usage-week')).toBeTruthy());
    expect(screen.getByTestId('usage-week').textContent).toMatch(/to/);
    expect(screen.getByText(/100,000 requests per day/)).toBeTruthy();
  });

  it('shows an error and offers a retry when the request fails', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Administrator access required.' }, 403));
    render(<AdminUsagePanel user={user} />);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Administrator access required.'));
    expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
  });

  it('says so when nothing has been recorded this week', async () => {
    fetchMock.mockResolvedValue(jsonResponse({
      ...report,
      lines: [{ counter: 'practice_answers', label: 'Practice answers recorded', used: 0, limit: 7000, percent: 0 }],
    }));
    render(<AdminUsagePanel user={user} />);
    await waitFor(() => expect(screen.getByTestId('usage-practice_answers')).toBeTruthy());
    expect(screen.getByText(/Nothing has been recorded yet this week/)).toBeTruthy();
  });

  it('asks the admin usage endpoint for the report', async () => {
    fetchMock.mockResolvedValue(jsonResponse(report));
    render(<AdminUsagePanel user={user} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain('/api/admin/usage');
  });
});
