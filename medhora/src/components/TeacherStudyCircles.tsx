import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { API_BASE } from '../lib/api';

type Circle = { id: string; name: string; joinCode: string; createdAt: string; members: number };

async function teacherRequest<T>(user: User, path: string, init: RequestInit = {}): Promise<T> {
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API_BASE}${path}`, { ...init, headers, cache: 'no-store' });
  const data = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${response.status}).`);
  return data as T;
}

/** A teacher creates the class circle and shares its join code with the class. */
export default function TeacherStudyCircles({ user }: { user: User }) {
  const [circles, setCircles] = useState<Circle[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await teacherRequest<{ circles: Circle[] }>(user, '/api/world/study-circle/owned');
      setCircles(result.circles);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Study circles are unavailable.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  async function create() {
    setBusy(true);
    setNotice('');
    try {
      const result = await teacherRequest<{ circle: { id: string; name: string; joinCode: string } }>(
        user, '/api/world/study-circle/create', { method: 'POST', body: JSON.stringify({ name }) },
      );
      setName('');
      setNotice(`Share the join code ${result.circle.joinCode} with your class.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The circle could not be created.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="teacher-section" aria-labelledby="teacher-circles-title">
      <div className="teacher-section-heading">
        <div>
          <p className="eyebrow">STUDY CIRCLES</p>
          <h2 id="teacher-circles-title">Class study circles</h2>
        </div>
        <span className="teacher-status-pill">{loading ? 'Loading' : `${circles.length} open`}</span>
      </div>
      <p className="teacher-section-copy">
        A study circle lets a class share a weekly focus goal and send ready-made cheers. Students never see each
        other's answers or progress, and there is no free-text chat.
      </p>
      <div className="teacher-circle-form">
        <label>
          <span>Circle name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Primary 4 Focus"
            maxLength={60}
          />
        </label>
        <button className="button-primary" disabled={busy || name.trim().length < 2} onClick={() => void create()}>
          {busy ? 'Creating…' : 'Create circle'}
        </button>
      </div>
      {notice && <p className="teacher-approved" role="status">{notice}</p>}
      {error && <p className="teacher-error" role="alert">{error}</p>}
      {!loading && circles.length === 0 && !error && (
        <p className="teacher-empty-panel" role="status">No study circles yet. Create one and share its join code.</p>
      )}
      {circles.length > 0 && (
        <ul className="teacher-circle-list">
          {circles.map((circle) => (
            <li key={circle.id}>
              <div>
                <strong>{circle.name}</strong>
                <small>{circle.members} learner{circle.members === 1 ? '' : 's'} joined</small>
              </div>
              <code>{circle.joinCode}</code>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
