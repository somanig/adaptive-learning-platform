import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle, signOutMedhora } from '../lib/firebase';
import { medhoraRequest, type StudentProgress } from '../lib/api';
import '../styles/progress.css';

function friendlyDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
}

function triesLabel(attempts: number, correct: number) {
  if (attempts === 0) return 'No answers saved yet';
  const tries = attempts === 1 ? '1 try' : `${attempts} tries`;
  return `${correct} right out of ${tries}`;
}

export default function ProgressPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [progress, setProgress] = useState<StudentProgress | null>(null);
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
    if (!user) { setProgress(null); return; }
    let active = true;
    setLoading(true);
    medhoraRequest<StudentProgress>(user, '/api/me/progress')
      .then((data) => {
        if (!active) return;
        // A malformed reply falls back to the honest empty state.
        setProgress({
          objectives: Array.isArray(data?.objectives) ? data.objectives : [],
          revisitPrompts: Array.isArray(data?.revisitPrompts) ? data.revisitPrompts : [],
        });
        setError('');
      })
      .catch((cause: unknown) => {
        if (active) {
          setProgress(null);
          setError(cause instanceof Error ? cause.message : 'Could not load your progress.');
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
    try { const auth = await getFirebaseAuth(); await signOutMedhora(auth); setProgress(null); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign-out failed.'); }
  }

  const objectives = progress?.objectives ?? [];
  const revisits = progress?.revisitPrompts ?? [];

  return (
    <main className="progress-page">
      <header className="progress-header">
        <a className="progress-brand" href="/">MEDHORA</a>
        <nav className="progress-header-links">
          <a href="/practice">Practice</a>
          {user && <button type="button" onClick={signOut}>Sign out</button>}
        </nav>
      </header>

      <div className="progress-body">
        <div className="progress-heading">
          <p className="progress-eyebrow">YOUR LEARNING</p>
          <h1>My progress</h1>
          <p>What you have practised, and what is worth another look.</p>
        </div>

        {!authReady && <p role="status">Checking your sign-in…</p>}

        {authReady && !user && (
          <section className="progress-card">
            <h2>Sign in to see your progress</h2>
            <p>Your practice is saved to your own account. Sign in with Google to see it.</p>
            <button className="progress-button" onClick={signIn}>Continue with Google</button>
            {error && <p className="progress-error" role="alert">{error}</p>}
          </section>
        )}

        {user && loading && <p role="status">Loading your progress…</p>}

        {user && !loading && error && (
          <section className="progress-card">
            <h2>Progress is not available for this account</h2>
            <p role="alert">{error}</p>
            <a className="progress-button" href="/practice">Go to practice</a>
          </section>
        )}

        {user && !loading && !error && objectives.length === 0 && (
          <section className="progress-card">
            <h2>Nothing saved yet</h2>
            <p>Answer a few questions and your progress will appear here.</p>
            <a className="progress-button" href="/practice">Start practising</a>
          </section>
        )}

        {user && !loading && !error && objectives.length > 0 && (
          <>
            {revisits.length > 0 && (
              <section className="progress-revisits" aria-label="Come back to these">
                {revisits.map((prompt) => {
                  const day = friendlyDate(prompt.nextReviewAt);
                  return (
                    <div className="progress-revisit" key={prompt.objectiveId}>
                      <span aria-hidden="true">⏰</span>
                      <div>
                        <strong>Come back to this: {prompt.title}</strong>
                        <p>A short review keeps it fresh.{day ? ` Ready from ${day}.` : ''}</p>
                      </div>
                    </div>
                  );
                })}
              </section>
            )}

            <ul className="progress-list" aria-label="Objectives you have practised">
              {objectives.map((objective) => (
                <li className="progress-row" key={objective.objectiveId}>
                  <div className="progress-row-text">
                    <strong>{objective.title}</strong>
                    <small>{objective.topic}{objective.code ? ` · ${objective.code}` : ''}</small>
                  </div>
                  <div className="progress-row-figures">
                    <span className={objective.revisitDue ? 'progress-chip is-revisit' : 'progress-chip'}>
                      {objective.mastery ?? 'Keep practising to see your mastery'}
                    </span>
                    <small>{triesLabel(objective.attempts, objective.correct)}</small>
                  </div>
                </li>
              ))}
            </ul>

            <p className="progress-note">Mastery comes from the learning engine and the answers you have saved.</p>
          </>
        )}
      </div>
    </main>
  );
}
