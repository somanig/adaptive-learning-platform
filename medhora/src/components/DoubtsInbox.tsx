import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  medhoraRequest,
  type DoubtPayload,
  type ReviewDoubtsPayload,
  type ReviewerDoubt,
} from '../lib/api';
import '../styles/doubt-box.css';

type Props = {
  user: User;
};

const MAX_CHARS = 500;

/**
 * The reviewer side of the doubt box. Safety doubts come first, then the child who
 * has waited longest. A child is shown only as a short reference, never by name.
 */
export default function DoubtsInbox({ user }: Props) {
  const [doubts, setDoubts] = useState<ReviewerDoubt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await medhoraRequest<ReviewDoubtsPayload>(user, '/api/review-doubts');
      setDoubts(Array.isArray(payload?.doubts) ? payload.doubts : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The doubt list could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  async function respond(doubt: ReviewerDoubt, close: boolean) {
    if (busyId) return;
    const reply = (drafts[doubt.id] ?? '').trim();
    if (!reply && !close) {
      setError('Write a reply, or use Close without a reply.');
      return;
    }
    setBusyId(doubt.id);
    setError('');
    setNotice('');
    try {
      await medhoraRequest<DoubtPayload>(user, `/api/review-doubts/${doubt.id}`, {
        method: 'POST',
        body: JSON.stringify(close ? { close: true } : { reply }),
      });
      setDoubts((current) => current.filter((item) => item.id !== doubt.id));
      setDrafts((current) => {
        const next = { ...current };
        delete next[doubt.id];
        return next;
      });
      setNotice(close ? 'Question closed for the child.' : 'Reply sent to the child.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The reply could not be saved.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <section className="admin-panel mh-doubt-inbox" aria-labelledby="mh-doubt-inbox-title">
      <div className="mh-doubt-inbox-heading">
        <div>
          <p className="eyebrow">STUDENT DOUBTS</p>
          <h2 id="mh-doubt-inbox-title">Questions from students</h2>
          <p className="admin-muted">
            Safety questions come first, then the longest wait. A child is shown as a short reference only.
          </p>
        </div>
        <button type="button" className="admin-text-button" onClick={() => { void load(); }} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {error && <p className="admin-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {loading && doubts.length === 0 && <p className="admin-muted" role="status">Loading questions…</p>}
      {!loading && !error && doubts.length === 0 && (
        <p className="admin-muted">No open questions. Students have nothing waiting for a reply.</p>
      )}

      {doubts.length > 0 && (
        <ul className="mh-doubt-inbox-list">
          {doubts.map((doubt) => (
            <li key={doubt.id} className={doubt.safetyFlag ? 'mh-doubt-card is-safety' : 'mh-doubt-card'}>
              <div className="mh-doubt-card-head">
                <strong>{doubt.topic}</strong>
                <span className="mh-doubt-card-ref">Child ref {doubt.actorRef}</span>
                <span className="mh-doubt-card-time">{doubt.createdAt}</span>
                {doubt.safetyFlag && <span className="mh-doubt-card-flag">Safety — check this first</span>}
              </div>
              {doubt.questionText && <p className="mh-doubt-card-question">{doubt.questionText}</p>}
              <p className="mh-doubt-card-message">{doubt.message}</p>
              <p className="mh-doubt-card-hint"><strong>Hint already given:</strong> {doubt.hint}</p>
              <label className="mh-doubt-label" htmlFor={`reply-${doubt.id}`}>Your reply</label>
              <textarea
                id={`reply-${doubt.id}`}
                className="mh-doubt-input"
                rows={2}
                maxLength={MAX_CHARS}
                value={drafts[doubt.id] ?? ''}
                onChange={(event) => setDrafts((current) => ({ ...current, [doubt.id]: event.target.value }))}
              />
              <div className="mh-doubt-actions">
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => { void respond(doubt, false); }}
                  disabled={busyId === doubt.id}
                >
                  {busyId === doubt.id ? 'Saving…' : 'Send reply'}
                </button>
                <button
                  type="button"
                  className="admin-text-button"
                  onClick={() => { void respond(doubt, true); }}
                  disabled={busyId === doubt.id}
                >
                  Close without a reply
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
