import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { medhoraRequest } from '../lib/api';
import '../styles/doubt-box.css';

type Doubt = {
  id: string;
  uid: string;
  message: string;
  hint: string;
  hintSource: 'tutor' | 'stored';
  status: string;
  distress: boolean;
  createdAt: string;
};

function when(value: string): string {
  const at = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
  return Number.isNaN(at.getTime())
    ? value
    : at.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

// TASK-076. The reviewer half of the doubt box: what a student asked, the hint they
// were given, and a clear mark on the ones that need a person rather than a hint.
export default function ReviewerDoubtsPanel({ user }: { user: User }) {
  const [doubts, setDoubts] = useState<Doubt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await medhoraRequest<{ doubts: Doubt[] }>(user, '/api/doubts?limit=50');
      setDoubts(data.doubts ?? []);
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : 'Could not load student questions.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="mh-card" aria-label="Student questions">
      <div className="doubt-review-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <p className="eyebrow">STUDENT QUESTIONS</p>
          <h2>Doubts awaiting help</h2>
        </div>
        <button type="button" className="mh-outline-button" onClick={() => void load()} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {error ? <p className="admin-error" role="alert">{error}</p> : null}
      {loading && doubts.length === 0 ? <p role="status">Loading student questions…</p> : null}
      {!loading && !error && doubts.length === 0 ? (
        <p>No student has asked a question yet. Questions appear here as soon as a student asks one.</p>
      ) : null}

      <ul className="doubt-review-list">
        {doubts.map((doubt) => (
          <li key={doubt.id}>
            <div className="doubt-review-meta">
              <span>{when(doubt.createdAt)}</span>
              <span>{doubt.distress ? 'Needs a trusted adult' : doubt.hintSource === 'tutor' ? 'Hint from the tutor' : 'Hint from the bank'}</span>
            </div>
            <blockquote>{doubt.message}</blockquote>
            <p className="doubt-review-hint"><strong>Hint given:</strong> {doubt.hint}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
