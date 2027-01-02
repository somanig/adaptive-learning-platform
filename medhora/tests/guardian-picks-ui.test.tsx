import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import ChildPickReasons from '../src/components/ChildPickReasons';
import { fetchChildPicks } from '../src/lib/guardianApi';

vi.mock('../src/lib/guardianApi', async () => {
  const actual = await vi.importActual<typeof import('../src/lib/guardianApi')>('../src/lib/guardianApi');
  return { ...actual, fetchChildPicks: vi.fn() };
});

const user = { getIdToken: vi.fn().mockResolvedValue('valid-token') } as unknown as User;

describe('parent view of the saved reasons', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists the stored reason for each recent pick', async () => {
    vi.mocked(fetchChildPicks).mockResolvedValue({
      picks: [{
        curriculumId: 'mathematics-4-common-P4-NA-WHOLE-1-01',
        topic: 'Numbers up to 100 000',
        code: 'P4-NA-WHOLE-1-01',
        ruleId: 'revisit_due',
        reason: "Let's bring back Numbers up to 100 000.",
        parentReason: 'A review of P4-NA-WHOLE-1-01 was due on 2026-12-31, so the engine picked it first.',
        createdAt: '2027-01-01 08:00:00',
      }],
    });

    render(<ChildPickReasons user={user} learnerId="sample-child" />);

    expect(await screen.findByRole('heading', { name: /why this work came up/i })).toBeInTheDocument();
    expect(await screen.findByText('Numbers up to 100 000')).toBeInTheDocument();
    expect(screen.getByText(/a review of P4-NA-WHOLE-1-01 was due/i)).toBeInTheDocument();
    expect(vi.mocked(fetchChildPicks)).toHaveBeenCalledWith(user, 'sample-child');
  });

  it('keeps an honest empty state before any plan exists', async () => {
    vi.mocked(fetchChildPicks).mockResolvedValue({ picks: [] });
    render(<ChildPickReasons user={user} learnerId="sample-child" />);
    expect(await screen.findByText(/no plan history yet/i)).toBeInTheDocument();
  });

  it('does not break the parent screen when the read fails', async () => {
    vi.mocked(fetchChildPicks).mockRejectedValue(new Error('offline'));
    render(<ChildPickReasons user={user} learnerId="sample-child" />);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/not available right now/i));
  });
});
