import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import ReportQuestionButton from '../src/components/ReportQuestionButton';

const user = {
  getIdToken: vi.fn().mockResolvedValue('valid-token'),
} as unknown as User;

function response(data: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => data } as Response;
}

function stubFetch(payload: unknown, ok = true, status = 200) {
  const fetchMock = vi.fn(
    async (_input: RequestInfo | URL, _init?: RequestInit) => response(payload, ok, status),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function openReport() {
  render(<ReportQuestionButton user={user} itemId="attempt-1" />);
  fireEvent.click(screen.getByRole('button', { name: /report this question/i }));
}

describe('ReportQuestionButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('offers only the fixed reasons and no free text box', () => {
    openReport();

    for (const label of [
      'The answer looks wrong',
      'The question is hard to understand',
      'Something looks broken or misspelled',
      'This is not the topic I chose',
      'Something feels unsafe or unkind',
    ]) {
      expect(screen.getByRole('radio', { name: label })).toBeInTheDocument();
    }
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('sends the item id and the chosen reason once, then confirms', async () => {
    const fetchMock = stubFetch({ duplicate: false, report: {} });
    openReport();

    fireEvent.click(screen.getByRole('radio', { name: 'The answer looks wrong' }));
    fireEvent.click(screen.getByRole('button', { name: /send report/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/report');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      itemId: 'attempt-1',
      reason: 'wrong_answer',
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/thank you/i);
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('tells the child when the report was already sent today', async () => {
    stubFetch({ duplicate: true, report: {} });
    openReport();

    fireEvent.click(screen.getByRole('radio', { name: 'The question is hard to understand' }));
    fireEvent.click(screen.getByRole('button', { name: /send report/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/already reported/i);
  });

  it('keeps the form and shows a safe message when the request fails', async () => {
    stubFetch({ error: 'rate_limited' }, false, 429);
    openReport();

    fireEvent.click(screen.getByRole('radio', { name: 'The answer looks wrong' }));
    fireEvent.click(screen.getByRole('button', { name: /send report/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be sent/i);
    expect(screen.getByRole('button', { name: /send report/i })).toBeEnabled();
  });
});
