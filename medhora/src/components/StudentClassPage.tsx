import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { fetchMyClasses, joinClass, leaveClass, type StudentClass } from '../lib/classApi';
import { medhoraRequest } from '../lib/api';
import './class-pages.css';

function joinedDate(value: string): string {
  const parsed = new Date(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}Z` : value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export default function StudentClassPage({ user }: { user: User }) {
  const [classes, setClasses] = useState<StudentClass[]>([]);
  const [code, setCode] = useState('');
  const [personalCode, setPersonalCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchMyClasses(user);
      setClasses(result.classes ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your class is unavailable.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  async function join() {
    setBusy('join');
    setNotice('');
    setError('');
    try {
      const result = await joinClass(user, code.trim());
      setCode('');
      setNotice(result.duplicate ? `You are already in ${result.class.name}.` : `You joined ${result.class.name}.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The class could not be joined.');
    } finally {
      setBusy('');
    }
  }

  async function leave(classId: string) {
    setBusy(`leave-${classId}`);
    setNotice('');
    setError('');
    try {
      await leaveClass(user, classId);
      setNotice('You left the class.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The class could not be left.');
    } finally {
      setBusy('');
    }
  }

  async function claimPersonal() {
    setBusy('claim');
    setError('');
    setNotice('');
    try {
      const result = await medhoraRequest<{ label: string; duplicate: boolean }>(user, '/api/roster/claim', {
        method: 'POST',
        body: JSON.stringify({ code: personalCode.trim() }),
      });
      setNotice(result.duplicate ? 'You are already in that class.' : `You joined the class as ${result.label}.`);
      setPersonalCode('');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That code did not work.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="class-student-page">
      <section className="mh-card class-student-card" aria-labelledby="student-personal-code-title">
        <div className="mh-card-heading">
          <div>
            <p className="mh-eyebrow">PERSONAL CODE</p>
            <h2 id="student-personal-code-title">A code from your teacher</h2>
          </div>
        </div>
        <p className="mh-muted">If your teacher imported the class list, use the personal code they gave you.</p>
        <form
          onSubmit={(event) => { event.preventDefault(); void claimPersonal(); }}
          className="class-join-form"
        >
          <label className="sr-only" htmlFor="personal-code">Personal code</label>
          <input
            id="personal-code"
            value={personalCode}
            onChange={(event) => setPersonalCode(event.target.value)}
            placeholder="ABC123"
            maxLength={12}
            autoComplete="off"
          />
          <button className="button-primary" type="submit" disabled={busy === 'claim' || personalCode.trim().length < 4}>
            {busy === 'claim' ? 'Joining…' : 'Use my code'}
          </button>
        </form>
      </section>

      <div className="mh-page-heading">
        <p className="mh-eyebrow">YOUR CLASS</p>
        <h1>My class</h1>
        <p>Join with the code from your teacher. Your teacher sees your display name and level, never your answers or progress.</p>
      </div>

      <section className="mh-card class-student-card" aria-labelledby="student-class-title">
        <div className="mh-card-heading">
          <div>
            <p className="mh-eyebrow">CLASS LINK</p>
            <h2 id="student-class-title">{classes.length ? 'Your classes' : 'Join a class'}</h2>
          </div>
          <span className="mh-evidence-tag">{loading ? 'Loading' : `${classes.length} joined`}</span>
        </div>

        {loading && <p className="mh-muted" role="status">Loading your class…</p>}
        {error && <p className="mh-error" role="alert">{error}</p>}
        {notice && <p className="class-note" role="status">{notice}</p>}

        {!loading && classes.length === 0 && !error && (
          <div className="mh-empty-inline">
            <span aria-hidden="true">▣</span>
            <div>
              <strong>No class yet</strong>
              <p>Ask your teacher for the six-character join code.</p>
            </div>
          </div>
        )}

        {classes.length > 0 && (
          <ul className="class-list class-student-list">
            {classes.map((classroom) => (
              <li className="class-card" key={classroom.id}>
                <div className="class-card-head">
                  <div>
                    <strong>{classroom.name}</strong>
                    <small>Joined {joinedDate(classroom.joinedAt)}</small>
                  </div>
                  <button
                    className="mh-text-link"
                    disabled={busy === `leave-${classroom.id}`}
                    onClick={() => void leave(classroom.id)}
                  >
                    {busy === `leave-${classroom.id}` ? 'Leaving…' : 'Leave class'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="class-form class-join-form">
          <label>
            <span>Join code</span>
            <input
              className="class-code-input"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="ABC123"
              maxLength={6}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <button
            className="mh-button-primary"
            disabled={busy === 'join' || code.trim().length !== 6}
            onClick={() => void join()}
          >
            {busy === 'join' ? 'Joining…' : 'Join class'}
          </button>
        </div>
        <p className="class-privacy-note">Only your display name and level are shared with your teacher.</p>
      </section>
    </div>
  );
}
