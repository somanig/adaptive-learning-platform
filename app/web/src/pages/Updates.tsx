import { useState } from 'react';
import { api, errorMessage } from '../api';
import { useFeatures } from '../features';
import { Alert, Button, Card, Field, Loading } from '../ui';

const AUDIENCES = [
  { value: 'all', label: 'Everyone' },
  { value: 'students', label: 'Students' },
  { value: 'parents', label: 'Parents' },
  { value: 'teachers', label: 'Teachers' },
];

function when(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Updates for learners, parents and teachers: what is new and what is coming. */
export function Updates(): JSX.Element {
  const { features, refresh } = useFeatures();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('students');
  const [kind, setKind] = useState<'update' | 'upcoming'>('upcoming');
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!features) return <Loading what="the updates" />;

  const canPost = features.role === 'admin' || features.isTeacher;
  const upcoming = features.updates.filter((entry) => entry.kind === 'upcoming');
  const news = features.updates.filter((entry) => entry.kind === 'update');

  const post = async (): Promise<void> => {
    setBusy(true);
    setProblem(null);
    setNotice(null);
    try {
      await api('/api/updates', { method: 'POST', body: { title, body, audience, kind } });
      setTitle('');
      setBody('');
      setNotice('Posted. Everyone in that group can see it now.');
      await refresh();
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Updates</h1>
      <Card title="Coming up" subtitle="Dates and events that are still ahead.">
        {upcoming.length === 0 ? (
          <p className="muted">Nothing coming up right now.</p>
        ) : (
          <ul className="list">
            {upcoming.map((entry) => (
              <li key={entry.id}>
                <div className="row">
                  <span className="pill">{when(entry.startsAt)}</span>
                  <strong>{entry.title}</strong>
                </div>
                <p className="muted">{entry.body}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="What is new" subtitle="Recent changes for your group.">
        {news.length === 0 ? (
          <p className="muted">No new notices.</p>
        ) : (
          <ul className="list">
            {news.map((entry) => (
              <li key={entry.id}>
                <div className="row">
                  <span className="pill">{entry.audience}</span>
                  <strong>{entry.title}</strong>
                  <span className="muted">{when(entry.startsAt)}</span>
                </div>
                <p className="muted">{entry.body}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {canPost ? (
        <Card title="Post an update" subtitle="Teachers and admins can tell a group about something coming up.">
          <Field label="Title" value={title} onChange={setTitle} />
          <Field label="What to say" value={body} onChange={setBody} />
          <div className="row">
            {AUDIENCES.map((entry) => (
              <Button
                key={entry.value}
                tone={audience === entry.value ? 'primary' : 'quiet'}
                onClick={() => setAudience(entry.value)}
              >
                {entry.label}
              </Button>
            ))}
          </div>
          <div className="row">
            <Button tone={kind === 'upcoming' ? 'primary' : 'quiet'} onClick={() => setKind('upcoming')}>
              Coming up
            </Button>
            <Button tone={kind === 'update' ? 'primary' : 'quiet'} onClick={() => setKind('update')}>
              News
            </Button>
          </div>
          {problem ? <Alert tone="bad">{problem}</Alert> : null}
          {notice ? <Alert tone="good">{notice}</Alert> : null}
          <Button disabled={busy} onClick={() => void post()}>
            {busy ? 'Posting…' : 'Post it'}
          </Button>
        </Card>
      ) : null}
    </>
  );
}
