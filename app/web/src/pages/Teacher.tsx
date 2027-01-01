import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Alert, Button, Card, Field, Loading } from '../ui';

interface Member {
  studentId: string;
  displayName: string;
  level: string;
  attempts: number;
  correct: number;
  lastActiveAt: string | null;
}

function accuracy(member: Member): string {
  if (member.attempts === 0) return 'no practice yet';
  return `${Math.round((member.correct / member.attempts) * 100)}% right`;
}

/** Teacher view: the learners in your class and what they have practised. */
export function Teacher(): JSX.Element {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('students');
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    try {
      const result = await api<{ members: Member[] }>('/api/teacher/class');
      setMembers(result.members);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const add = async (): Promise<void> => {
    setProblem(null);
    setNotice(null);
    try {
      const result = await api<{ members: Member[] }>('/api/teacher/class', {
        method: 'POST',
        body: { code },
      });
      setMembers(result.members);
      setCode('');
      setNotice('Learner added to your class.');
    } catch (error) {
      setProblem(errorMessage(error));
    }
  };

  const post = async (): Promise<void> => {
    setProblem(null);
    setNotice(null);
    try {
      await api('/api/updates', { method: 'POST', body: { title, body, audience, kind: 'upcoming' } });
      setTitle('');
      setBody('');
      setNotice('Posted to that group.');
    } catch (error) {
      setProblem(errorMessage(error));
    }
  };

  if (!members) return <Loading what="your class" />;

  return (
    <>
      <h1>Teacher view</h1>
      {problem ? <Alert tone="bad">{problem}</Alert> : null}
      {notice ? <Alert tone="good">{notice}</Alert> : null}

      <Card title="Your class" subtitle="Practice activity only. Answers and hints are never shown here.">
        <ul className="list">
          {members.map((member) => (
            <li key={member.studentId}>
              <div className="row">
                <strong>{member.displayName}</strong>
                <span className="pill">{member.level}</span>
                <span className="muted">
                  {member.attempts} attempts · {accuracy(member)}
                </span>
              </div>
              {member.lastActiveAt ? (
                <p className="muted">Last practised {new Date(member.lastActiveAt).toLocaleDateString()}</p>
              ) : null}
            </li>
          ))}
          {members.length === 0 ? (
            <li className="muted">No learners yet. Add one with the code from their practice screen.</li>
          ) : null}
        </ul>
      </Card>

      <Card title="Add a learner" subtitle="Ask the learner for the code on their practice screen.">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
        >
          <Field label="Learner code" value={code} onChange={setCode} hint="Looks like FROG-2468." />
          <Button type="submit" disabled={code.trim().length === 0}>
            Add to my class
          </Button>
        </form>
      </Card>

      <Card title="Tell your class what is coming" subtitle="Students and their parents will see this in Updates.">
        <Field label="Title" value={title} onChange={setTitle} />
        <Field label="What to say" value={body} onChange={setBody} />
        <div className="row">
          {[
            { value: 'students', label: 'Students' },
            { value: 'parents', label: 'Parents' },
            { value: 'all', label: 'Everyone' },
          ].map((entry) => (
            <Button
              key={entry.value}
              tone={audience === entry.value ? 'primary' : 'quiet'}
              onClick={() => setAudience(entry.value)}
            >
              {entry.label}
            </Button>
          ))}
        </div>
        <Button disabled={title.trim().length < 3} onClick={() => void post()}>
          Post it
        </Button>
      </Card>
    </>
  );
}
