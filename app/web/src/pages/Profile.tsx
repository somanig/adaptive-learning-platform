import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { useFeatures } from '../features';
import { navigate } from '../router';
import { useSession } from '../session';
import { Alert, Button, Card, Field, Loading } from '../ui';

interface Profile {
  id: string;
  role: string;
  chosenRole: string | null;
  isTeacher: boolean;
  displayName: string;
  username: string;
  email: string | null;
  level: string | null;
}

const LEVELS = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];

const ROLE_LABELS: Record<string, string> = {
  student: 'Student',
  parent: 'Parent',
  teacher: 'Teacher',
  admin: 'Admin',
  reviewer: 'Reviewer',
};

/** Profile and the role-lock rule. */
export function Profile(): JSX.Element {
  const { refresh: refreshSession } = useSession();
  const { refresh: refreshFeatures } = useFeatures();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [level, setLevel] = useState('P6');
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [nextPasscode, setNextPasscode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    try {
      const result = await api<{ profile: Profile }>('/api/me/profile');
      setProfile(result.profile);
      setDisplayName(result.profile.displayName);
      setEmail(result.profile.email ?? '');
      setLevel(result.profile.level ?? 'P6');
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (task: () => Promise<void>): Promise<void> => {
    setProblem(null);
    setNotice(null);
    try {
      await task();
    } catch (error) {
      setProblem(errorMessage(error));
    }
  };

  const saveDetails = (): Promise<void> =>
    run(async () => {
      await api<{ profile: Profile }>('/api/me/profile', {
        method: 'POST',
        body: {
          displayName,
          email,
          level: profile?.role === 'student' ? level : undefined,
        },
      });
      await load();
      setNotice('Saved.');
    });

  const savePasscode = (): Promise<void> =>
    run(async () => {
      await api('/api/me/passcode', { method: 'POST', body: { currentPasscode, nextPasscode } });
      setCurrentPasscode('');
      setNextPasscode('');
      setNotice('Passcode changed.');
    });

  const changeRole = (role: string): Promise<void> =>
    run(async () => {
      const result = await api<{ message: string }>('/api/me/role', { method: 'POST', body: { role } });
      await refreshSession();
      await refreshFeatures();
      await load();
      setNotice(result.message);
    });

  if (!profile) return <Loading what="your details" />;

  const locked = profile.role === 'student' || profile.role === 'reviewer';
  const roleChoices =
    profile.role === 'admin'
      ? ['student', 'parent', 'teacher', 'reviewer', 'admin']
      : profile.role === 'guardian'
        ? ['parent', 'teacher']
        : [];

  return (
    <>
      <h1>My details</h1>
      {problem ? <Alert tone="bad">{problem}</Alert> : null}
      {notice ? <Alert tone="good">{notice}</Alert> : null}

      <Card title="Who you are" subtitle={`Signed in as ${profile.username}`}>
        <p>
          <span className="pill">{profile.isTeacher ? 'teacher' : profile.role}</span>{' '}
          {profile.chosenRole ? `You picked ${ROLE_LABELS[profile.chosenRole] ?? profile.chosenRole}.` : null}
        </p>
        {profile.role === 'student' ? (
          <p className="muted">
            A student stays a student. That keeps your practice record honest. You can still change your name,
            level and passcode here.
          </p>
        ) : null}
        {profile.role === 'guardian' ? (
          <p className="muted">
            Many people are both a parent and a teacher, so you can switch between the two as often as you need.
          </p>
        ) : null}
        {profile.role === 'admin' ? (
          <p className="muted">An admin can look at the app as any role, including a student.</p>
        ) : null}
        {profile.role === 'reviewer' ? (
          <p className="muted">A reviewer keeps the reviewer role. An admin can change it if it was a mistake.</p>
        ) : null}
        {roleChoices.length > 0 ? (
          <div className="choices" role="group" aria-label="View the app as">
            {roleChoices.map((role) => (
              <Button
                key={role}
                tone={profile.chosenRole === role ? 'primary' : 'quiet'}
                onClick={() => void changeRole(role)}
              >
                {ROLE_LABELS[role] ?? role}
              </Button>
            ))}
          </div>
        ) : null}
        {locked ? <p className="hint">Your role is locked. Ask an admin if it is wrong.</p> : null}
      </Card>

      <Card title="Your information" subtitle="You can change these whenever you like.">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void saveDetails();
          }}
        >
          <Field label="Your name" value={displayName} onChange={setDisplayName} />
          <Field label="Email (optional)" value={email} onChange={setEmail} type="email" />
          {profile.role === 'student' ? (
            <p className="field">
              <label htmlFor="profile-level">Your level</label>
              <select id="profile-level" value={level} onChange={(event) => setLevel(event.target.value)}>
                {LEVELS.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry}
                  </option>
                ))}
              </select>
            </p>
          ) : null}
          <Button type="submit">Save my details</Button>
        </form>
      </Card>

      <Card title="Change your passcode">
        <Field label="Current passcode" value={currentPasscode} onChange={setCurrentPasscode} type="password" />
        <Field label="New passcode" value={nextPasscode} onChange={setNextPasscode} type="password" hint="At least eight characters." />
        <Button
          tone="quiet"
          disabled={currentPasscode.length === 0 || nextPasscode.length < 8}
          onClick={() => void savePasscode()}
        >
          Change passcode
        </Button>
      </Card>

      <Card title="Back to your area">
        <Button tone="quiet" onClick={() => navigate('/')}>
          Go home
        </Button>
      </Card>
    </>
  );
}
