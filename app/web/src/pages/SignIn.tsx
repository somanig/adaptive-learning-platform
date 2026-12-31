import { useState } from 'react';
import { errorMessage } from '../api';
import { useSession } from '../session';
import { Alert, Button, Card, Field } from '../ui';

const DEMO_ACCOUNTS = [
  { label: 'Learner (child)', username: 'student.demo', passcode: 'demo-student-1' },
  { label: 'Guardian (parent)', username: 'guardian.demo', passcode: 'demo-guardian-1' },
  { label: 'Reviewer', username: 'reviewer.demo', passcode: 'demo-reviewer-1' },
  { label: 'Admin', username: 'admin.demo', passcode: 'demo-admin-1' },
];

export function SignIn(): JSX.Element {
  const { signIn } = useSession();
  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (name: string, code: string): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      await signIn(name, code);
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="signin">
      <h1>MEDHORA</h1>
      <p className="muted">Maths practice for Primary 1 to Primary 6.</p>
      <Card title="Sign in">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submit(username, passcode);
          }}
        >
          <Field label="Your name on this app" value={username} onChange={setUsername} hint="For example: student.demo" />
          <Field label="Passcode" value={passcode} onChange={setPasscode} type="password" />
          <Button type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
        {error ? <Alert tone="bad">{error}</Alert> : null}
      </Card>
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
                    void submit(account.username, account.passcode);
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
