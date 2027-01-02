import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle, signOutMedhora } from '../lib/firebase';
import StudyPlanBuilder from '../components/StudyPlanBuilder';
import { medhoraRequest, type NextSteps } from '../lib/api';
import ReadAloudButton from '../components/ReadAloudButton';
import '../styles/next-steps.css';

const actionLabels: Record<string, string> = {
  'try-again': 'Try again',
  'keep-going': 'Keep going',
  'new-topic': 'Start',
};

function practiceHref(topic: string) {
  return `/practice?topic=${encodeURIComponent(topic)}`;
}

export default function NextStepsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [steps, setSteps] = useState<NextSteps['steps']>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    getFirebaseAuth().then((auth) => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, (next) => { setUser(next); setAuthReady(true); });
    }).catch((cause: unknown) => {
      if (active) {
        setError(cause instanceof Error ? cause.message : 'Sign-in is unavailable.');
        setAuthReady(true);
      }
    });
    return () => { active = false; unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!user) { setSteps([]); return; }
    let active = true;
    setLoading(true);
    medhoraRequest<NextSteps>(user, '/api/me/next-steps')
      .then((data) => {
        if (!active) return;
        setSteps(Array.isArray(data?.steps) ? data.steps : []);
        setError('');
      })
      .catch((cause: unknown) => {
        if (active) {
          setSteps([]);
          setError(cause instanceof Error ? cause.message : 'Could not load what to do next.');
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user]);

  async function signIn() {
    try { const auth = await getFirebaseAuth(); await signInWithGoogle(auth); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Google sign-in failed.'); }
  }
  async function signOut() {
    if (!user) return;
    try { const auth = await getFirebaseAuth(); await signOutMedhora(auth); setSteps([]); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign-out failed.'); }
  }

  return (
    <main className="next-steps-page">
      <header className="next-steps-header">
        <a className="next-steps-brand" href="/">MEDHORA</a>
        <nav className="next-steps-header-links">
          <a href="/practice">Practice</a>
          {user && <button type="button" onClick={signOut}>Sign out</button>}
        </nav>
      </header>

      <div className="next-steps-body">
        <div className="next-steps-heading">
          <p className="next-steps-eyebrow">YOUR NEXT STEPS</p>
          <h1>What to do next</h1>
          <p>A few small things to try today. Pick one and start when you are ready.</p>
          <ReadAloudButton text="What to do next. A few small things to try today. Pick one and start when you are ready." />
        </div>

        {!authReady && <p role="status">Checking your sign-in…</p>}

        {authReady && !user && (
          <section className="next-steps-card">
            <h2>Sign in to see what to do next</h2>
            <p>Your answers are saved to your own account. Sign in with Google to see your next steps.</p>
            <button className="next-steps-button" onClick={signIn}>Continue with Google</button>
            {error && <p className="next-steps-error" role="alert">{error}</p>}
          </section>
        )}

        {user && loading && <p role="status">Loading your next steps…</p>}

        {user && !loading && error && (
          <section className="next-steps-card">
            <h2>Next steps are not available for this account</h2>
            <p role="alert">{error}</p>
            <a className="next-steps-button" href="/practice">Go to practice</a>
          </section>
        )}

        {user && !loading && !error && steps.length === 0 && (
          <section className="next-steps-card">
            <h2>Nothing to show yet</h2>
            <p>Once your topics are ready, your next steps will appear here.</p>
            <a className="next-steps-button" href="/practice">Go to practice</a>
          </section>
        )}

        {user && authReady && !error && <StudyPlanBuilder user={user} />}

        {user && !loading && !error && steps.length > 0 && (
          <>
            <ol className="next-steps-list" aria-label="What to do next">
              {steps.map((step) => (
                <li className={`next-steps-item is-${step.kind}`} key={`${step.kind}-${step.topic}`}>
                  <div className="next-steps-text">
                    <strong>{step.topic}</strong>
                    <p>{step.sentence}</p>
                  </div>
                  <a className="next-steps-button" href={practiceHref(step.topic)}>
                    {actionLabels[step.kind] ?? 'Start'}
                  </a>
                </li>
              ))}
            </ol>
            <p className="next-steps-note">These ideas come from the questions you have already answered.</p>
          </>
        )}
      </div>
    </main>
  );
}
