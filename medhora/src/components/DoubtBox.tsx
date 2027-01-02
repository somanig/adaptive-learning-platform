import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  medhoraRequest,
  type DoubtPayload,
  type DoubtsPayload,
  type StudentDoubt,
} from '../lib/api';
import '../styles/doubt-box.css';

type Props = {
  user: User;
  topic: string;
  attemptId: string | null;
  questionText: string;
  /** Lets the practice screen hold the automatic next question while this is open. */
  onOpenChange?: (open: boolean) => void;
};

const MIN_CHARS = 4;
const MAX_CHARS = 500;

function newRequestId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `doubt-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

function statusLabel(doubt: StudentDoubt): string {
  if (doubt.status === 'answered') return 'A teacher replied';
  if (doubt.status === 'closed') return 'Closed';
  return 'Waiting for a teacher';
}

/**
 * The child's own doubt box. Asking is a choice: it starts closed, it says so, and
 * the hint comes back on the same screen after the question is sent.
 */
export default function DoubtBox({ user, topic, attemptId, questionText, onOpenChange }: Props) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [answer, setAnswer] = useState<StudentDoubt | null>(null);
  const [history, setHistory] = useState<StudentDoubt[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const requestId = useRef(newRequestId());
  const resultRef = useRef<HTMLDivElement | null>(null);

  const setOpenState = useCallback((next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  }, [onOpenChange]);

  useEffect(() => () => { onOpenChange?.(false); }, [onOpenChange]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const payload = await medhoraRequest<DoubtsPayload>(user, '/api/me/doubts');
      setHistory(Array.isArray(payload?.doubts) ? payload.doubts.slice(0, 5) : []);
    } catch (cause) {
      setHistoryError(cause instanceof Error ? cause.message : 'Your questions could not be loaded.');
    } finally {
      setHistoryLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!open) return;
    void loadHistory();
  }, [open, loadHistory]);

  useEffect(() => {
    if (answer) resultRef.current?.focus();
  }, [answer]);

  function cancel() {
    setOpenState(false);
    setError('');
  }

  async function send() {
    const trimmed = message.trim();
    if (trimmed.length < MIN_CHARS || sending) return;
    setSending(true);
    setError('');
    try {
      const payload = await medhoraRequest<DoubtPayload>(user, '/api/me/doubts', {
        method: 'POST',
        body: JSON.stringify({
          requestId: requestId.current,
          topic,
          attemptId,
          questionText,
          message: trimmed,
        }),
      });
      setAnswer(payload.doubt);
      setMessage('');
      requestId.current = newRequestId();
      void loadHistory();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your question could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  }

  if (!open) {
    return (
      <div className="mh-doubt">
        <button type="button" className="mh-doubt-open" onClick={() => setOpenState(true)}>
          <span aria-hidden="true">?</span> I'm stuck on this question
        </button>
        <p className="mh-doubt-reassure">Asking is up to you. You can also skip it and keep practising.</p>
      </div>
    );
  }

  return (
    <section className="mh-doubt is-open" aria-labelledby="mh-doubt-title">
      <h3 id="mh-doubt-title" className="mh-doubt-title">Ask about this question</h3>
      <p className="mh-doubt-question">You are working on: {questionText}</p>
      <label className="mh-doubt-label" htmlFor="mh-doubt-message">What is confusing?</label>
      <textarea
        id="mh-doubt-message"
        className="mh-doubt-input"
        value={message}
        maxLength={MAX_CHARS}
        rows={3}
        placeholder="Say what you are stuck on, in your own words."
        aria-describedby="mh-doubt-privacy"
        onChange={(event) => setMessage(event.target.value)}
      />
      <p className="mh-doubt-privacy" id="mh-doubt-privacy">
        Do not write your name, phone number, email or home address. A teacher and the tutor read this.
      </p>

      {error && <p className="mh-doubt-error" role="alert">{error}</p>}

      <div className="mh-doubt-actions">
        <button
          type="button"
          className="mh-button-primary"
          onClick={() => { void send(); }}
          disabled={sending || message.trim().length < MIN_CHARS}
        >
          {sending ? 'Sending…' : 'Send my question'}
        </button>
        <button type="button" className="mh-outline-button" onClick={cancel} disabled={sending}>
          Cancel
        </button>
      </div>

      {answer && (
        <div
          className={answer.safetyFlag ? 'mh-doubt-result is-safety' : 'mh-doubt-result'}
          role="status"
          aria-live="polite"
          ref={resultRef}
          tabIndex={-1}
        >
          {answer.safetyFlag ? (
            <>
              <strong>Please talk to a grown-up you trust.</strong>
              <p>{answer.hint}</p>
            </>
          ) : (
            <>
              <strong>Here is a hint while you wait.</strong>
              <p>{answer.hint}</p>
              <p className="mh-doubt-sent">Your question is with a teacher. You do not need to wait — keep going if you like.</p>
            </>
          )}
        </div>
      )}

      <div className="mh-doubt-history">
        <h4 className="mh-doubt-history-title">Your questions</h4>
        {historyLoading && <p role="status" className="mh-doubt-muted">Loading your questions…</p>}
        {historyError && <p className="mh-doubt-error" role="alert">{historyError}</p>}
        {!historyLoading && !historyError && history.length === 0 && (
          <p className="mh-doubt-muted">You have not asked anything yet.</p>
        )}
        {history.length > 0 && (
          <ul className="mh-doubt-list">
            {history.map((doubt) => (
              <li key={doubt.id} className={doubt.safetyFlag ? 'is-safety' : undefined}>
                <p className="mh-doubt-list-question">{doubt.questionText || doubt.topic}</p>
                <p className="mh-doubt-list-message">{doubt.message}</p>
                <p className="mh-doubt-list-meta">{statusLabel(doubt)}</p>
                {doubt.reply && <p className="mh-doubt-list-reply"><strong>Your teacher said:</strong> {doubt.reply}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
