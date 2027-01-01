import { useState } from 'react';
import { errorMessage } from '../api';
import { useSession } from '../session';
import { Alert, Button, Card, Field } from '../ui';

const DEMO_ACCOUNTS = [
  { label: 'Learner (child)', username: 'student.demo', passcode: 'demo-student-1' },
  { label: 'Learner with practice open', username: 'student.two', passcode: 'demo-student-2' },
  { label: 'Parent', username: 'guardian.demo', passcode: 'demo-guardian-1' },
  { label: 'Teacher', username: 'teacher.demo', passcode: 'demo-teacher-1' },
  { label: 'Reviewer', username: 'reviewer.demo', passcode: 'demo-reviewer-1' },
  { label: 'Admin', username: 'admin.demo', passcode: 'demo-admin-1' },
];

const LEVELS = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];

type Tab = 'sign-in' | 'create' | 'admin';

export function SignIn(): JSX.Element {
  const { signIn, signUp, signInAdmin } = useSession();
  const [tab, setTab] = useState<Tab>('sign-in');
  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [role, setRole] = useState<'student' | 'parent' | 'teacher'>('student');
  const [level, setLevel] = useState('P6');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (task: () => Promise<void>): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="signin">
      <h1>MEDHORA</h1>
      <p className="muted">Maths, English and Science practice for Primary 1 to Primary 6.</p>

      <div className="row" role="tablist" aria-label="How to sign in">
        <Button tone={tab === 'sign-in' ? 'primary' : 'quiet'} onClick={() => setTab('sign-in')}>
          Sign in
        </Button>
        <Button tone={tab === 'create' ? 'primary' : 'quiet'} onClick={() => setTab('create')}>
          Create an account
        </Button>
        <Button tone={tab === 'admin' ? 'primary' : 'quiet'} onClick={() => setTab('admin')}>
          Admin sign in
        </Button>
      </div>

      {tab === 'sign-in' ? (
        <Card title="Sign in">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void run(() => signIn(username, passcode));
            }}
          >
            <Field label="Your name on this app" value={username} onChange={setUsername} hint="For example: student.demo" />
            <Field label="Passcode" value={passcode} onChange={setPasscode} type="password" />
            <Button type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </Card>
      ) : null}

      {tab === 'create' ? (
        <Card title="Create an account" subtitle="You choose whether you are a student, a parent or a teacher.">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void run(() =>
                signUp({
                  displayName,
                  username: newUsername,
                  passcode: newPasscode,
                  role,
                  level: role === 'student' ? level : undefined,
                }),
              );
            }}
          >
            <Field label="Your name" value={displayName} onChange={setDisplayName} />
            <Field label="Name on this app" value={newUsername} onChange={setNewUsername} hint="Letters and numbers, no spaces." />
            <Field label="Passcode" value={newPasscode} onChange={setNewPasscode} type="password" hint="At least eight characters." />
            <fieldset className="field">
              <legend>I am a…</legend>
              <div className="choices">
                {(['student', 'parent', 'teacher'] as const).map((option) => (
                  <Button
                    key={option}
                    tone={role === option ? 'primary' : 'quiet'}
                    onClick={() => setRole(option)}
                  >
                    {option === 'student' ? 'Student' : option === 'parent' ? 'Parent' : 'Teacher'}
                  </Button>
                ))}
              </div>
              <span className="hint">
                Pick carefully: a student cannot change this later. A parent and a teacher can switch between the two.
              </span>
            </fieldset>
            {role === 'student' ? (
              <p className="field">
                <label htmlFor="signup-level">Your level</label>
                <select id="signup-level" value={level} onChange={(event) => setLevel(event.target.value)}>
                  {LEVELS.map((entry) => (
                    <option key={entry} value={entry}>
                      {entry}
                    </option>
                  ))}
                </select>
              </p>
            ) : null}
            <Button type="submit" disabled={busy}>
              {busy ? 'Making your account…' : 'Create my account'}
            </Button>
          </form>
        </Card>
      ) : null}

      {tab === 'admin' ? (
        <Card title="Admin sign in" subtitle="Only the two school admin email addresses can sign in here.">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void run(() => signInAdmin(email, passcode));
            }}
          >
            <Field label="Admin email" value={email} onChange={setEmail} type="email" hint="For example: name@gmail.com" />
            <Field label="Passcode" value={passcode} onChange={setPasscode} type="password" />
            <Button type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in as admin'}
            </Button>
          </form>
          <p className="muted">
            Any other address is refused here. Demo passcodes for the two admin accounts are written in
            <code> app/README.md</code>.
          </p>
        </Card>
      ) : null}

      {error ? <Alert tone="bad">{error}</Alert> : null}

      <Card title="Demo accounts" subtitle="Made-up accounts for trying the app. There is no real child data here.">
        <ul className="list">
          {DEMO_ACCOUNTS.map((account) => (
            <li key={account.username}>
              <div className="row">
                <strong>{account.label}</strong>
                <span className="muted">
                  {account.username} / {account.passcode}
                </span>
                <Button
                  tone="quiet"
                  onClick={() => {
                    setUsername(account.username);
                    setPasscode(account.passcode);
                    setTab('sign-in');
                    void run(() => signIn(account.username, account.passcode));
                  }}
                >
                  Sign in as this account
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
