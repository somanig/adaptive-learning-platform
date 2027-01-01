import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { featuresApi, type TeacherLearner } from '../lib/featuresApi';
import './TeacherView.css';

function lastActive(value: string | null): string {
  if (!value) return 'Not yet';
  const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** The teacher's own view: the learners linked to them, plus a way to post an update. */
export default function TeacherView(props: { user: User }) {
  const [learners, setLearners] = useState<TeacherLearner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('student');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await featuresApi.teacherOverview(props.user);
      setLearners(data.learners);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not load your class.');
    } finally {
      setLoading(false);
    }
  }, [props.user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function post(event: FormEvent) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!title.trim() || !body.trim()) {
      setError('Give the update a title and a message.');
      return;
    }
    setBusy(true);
    try {
      await featuresApi.postUpdate(props.user, { title, body, audience, kind: 'update' });
      setTitle('');
      setBody('');
      setNotice('Posted. Everyone in that group can see it now.');
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not post that update.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mh-page-heading">
        <p className="mh-eyebrow">YOUR CLASS</p>
        <h1>Teacher view</h1>
        <p>Learners appear here once a parent or guardian links them to your account.</p>
      </div>

      {error ? <p className="mh-error" role="alert">{error}</p> : null}

      <section className="mh-card">
        <h2 className="mh-teacher-heading">Learners</h2>
        {loading ? <p className="mh-muted">Loading your learners…</p> : null}
        {!loading && learners.length === 0 ? (
          <p className="mh-muted">No learners are linked to your account yet.</p>
        ) : null}
        {learners.length > 0 ? (
          <div className="mh-teacher-table" role="table" aria-label="Linked learners">
            <div className="mh-teacher-row mh-teacher-row-head" role="row">
              <span role="columnheader">Learner</span>
              <span role="columnheader">Level</span>
              <span role="columnheader">Questions</span>
              <span role="columnheader">Accuracy</span>
              <span role="columnheader">Last active</span>
            </div>
            {learners.map((learner) => (
              <div className="mh-teacher-row" role="row" key={learner.uid}>
                <span role="cell">{learner.name}</span>
                <span role="cell">{learner.level === null ? '—' : `P${learner.level}`}</span>
                <span role="cell">{learner.attempts}</span>
                <span role="cell">{learner.accuracy === null ? 'No data yet' : `${learner.accuracy}%`}</span>
                <span role="cell">{lastActive(learner.lastActive)}</span>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      <section className="mh-card mh-teacher-post">
        <h2 className="mh-teacher-heading">Post an update</h2>
        <form onSubmit={post}>
          <label className="mh-teacher-field">
            <span>Title</span>
            <input value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label className="mh-teacher-field">
            <span>Message</span>
            <textarea value={body} rows={4} maxLength={2000} onChange={(event) => setBody(event.target.value)} />
          </label>
          <label className="mh-teacher-field">
            <span>Who sees it</span>
            <select value={audience} onChange={(event) => setAudience(event.target.value)}>
              <option value="student">Learners</option>
              <option value="parent">Parents</option>
              <option value="teacher">Teachers</option>
              <option value="all">Everyone</option>
            </select>
          </label>
          {notice ? <p className="mh-teacher-notice" role="status">{notice}</p> : null}
          <button type="submit" className="mh-button-primary" disabled={busy}>
            {busy ? 'Posting…' : 'Post update'}
          </button>
        </form>
      </section>
    </>
  );
}
