import { useEffect, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle } from '../lib/firebase';
import {
  medhoraRequest,
  type PracticeAnswerReply,
  type StartingCheckAim,
  type StartingCheckReply,
  type StartingCheckTask,
} from '../lib/api';
import ReadAloudButton from '../components/ReadAloudButton';
import TextSizeControl from '../components/TextSizeControl';
import '../styles/starting-check.css';

type Answer = { outcome: PracticeAnswerReply['outcome']; correctAnswer: string };

export default function StartingCheckPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tasks, setTasks] = useState<StartingCheckTask[]>([]);
  const [needed, setNeeded] = useState<boolean | null>(null);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [aims, setAims] = useState<StartingCheckAim[]>([]);
  const [startHere, setStartHere] = useState<{ topic: string } | null>(null);
  const [practiceHref, setPracticeHref] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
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
    if (!user) { setNeeded(null); setTasks([]); return; }
    let active = true;
    setLoading(true);
    medhoraRequest<StartingCheckReply>(user, '/api/me/starting-check')
      .then((data) => {
        if (!active) return;
        setNeeded(Boolean(data.needed));
        setTasks(Array.isArray(data.tasks) ? data.tasks : []);
        setAims(Array.isArray(data.aims) ? data.aims : []);
        setStartHere(data.startHere ?? null);
        setPracticeHref(data.practiceHref ?? null);
        setFinished(!data.needed);
        setError('');
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not start the starting check.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user]);

  async function signIn() {
    try { const auth = await getFirebaseAuth(); await signInWithGoogle(auth); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Google sign-in failed.'); }
  }

  const task = tasks[index] ?? null;
  const answeredCount = index + (answer ? 1 : 0);

  async function sendAnswer(value: string) {
    if (!user || !task || !value.trim()) return;
    setError('');
    try {
      const reply = await medhoraRequest<PracticeAnswerReply>(user, '/api/practice/answer', {
        method: 'POST',
        body: JSON.stringify({ attemptId: task.attemptId, answer: value.trim() }),
      });
      setAnswer({ outcome: reply.outcome, correctAnswer: reply.correctAnswer });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save that answer.');
    }
  }

  function submitAnswer(event: FormEvent) {
    event.preventDefault();
    void sendAnswer(input);
  }

  async function next() {
    if (!user) return;
    const done = index + 1 >= tasks.length;
    setAnswer(null);
    setInput('');
    if (!done) { setIndex(index + 1); return; }
    setLoading(true);
    try {
      const reply = await medhoraRequest<StartingCheckReply>(user, '/api/me/starting-check', {
        method: 'POST',
        body: JSON.stringify({ attemptIds: tasks.map((entry) => entry.attemptId) }),
      });
      setAims(Array.isArray(reply.aims) ? reply.aims : []);
      setStartHere(reply.startHere ?? null);
      setPracticeHref(reply.practiceHref ?? null);
      setFinished(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the starting check.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="starting-check-page">
      <header className="starting-check-header">
        <a className="starting-check-brand" href="/">MEDHORA</a>
        <nav className="starting-check-header-links">
          <a href="/practice">Practice</a>
          <a href="/next-steps">What to do next</a>
        </nav>
      </header>

      <div className="starting-check-body">
        {!authReady && <p role="status">Checking your sign-in…</p>}

        {authReady && !user && (
          <section className="starting-check-card">
            <h1>Sign in to start</h1>
            <p>The starting check is a few short questions. Sign in with Google to begin.</p>
            <button className="starting-check-button" onClick={signIn}>Continue with Google</button>
            {error && <p className="starting-check-error" role="alert">{error}</p>}
          </section>
        )}

        {user && loading && <p role="status">Setting up your questions…</p>}

        {user && !loading && error && (
          <section className="starting-check-card">
            <h1>We could not start the check</h1>
            <p role="alert">{error}</p>
            <a className="starting-check-button" href="/practice">Go to practice</a>
          </section>
        )}

        {user && !loading && !error && needed && task && !finished && (
          <section className="starting-check-card">
            <p className="starting-check-progress">
              Question {index + 1} of {tasks.length}
            </p>
            <h1>{task.topic}</h1>
            <p className="starting-check-question">{task.question.text}</p>
            <ReadAloudButton text={task.question.text} />
            {answer ? (
              <div className="starting-check-feedback" role="status">
                <p>{answer.outcome === 'correct'
                  ? 'That is right.'
                  : `The answer is ${answer.correctAnswer}.`}</p>
                <button className="starting-check-button" onClick={next}>
                  {index + 1 >= tasks.length ? 'See where I start' : 'Next question'}
                </button>
              </div>
            ) : (
              <form onSubmit={submitAnswer} className="starting-check-form">
                {task.question.choices && task.question.choices.length > 0 && (
                  <div className="starting-check-choices">
                    {task.question.choices.map((choice) => (
                      <button
                        key={choice}
                        type="button"
                        onClick={() => { setInput(choice); void sendAnswer(choice); }}
                      >
                        {choice}
                      </button>
                    ))}
                  </div>
                )}
                <label htmlFor="starting-check-answer">Your answer</label>
                <input
                  id="starting-check-answer"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  autoComplete="off"
                  inputMode="text"
                />
                <button className="starting-check-button" type="submit">Send answer</button>
              </form>
            )}
          </section>
        )}

        {user && !loading && !error && needed && !task && (
          <section className="starting-check-card">
            <h1>No questions ready yet</h1>
            <p>Your topics are not ready for a starting check. You can still practise.</p>
            <a className="starting-check-button" href="/practice">Go to practice</a>
          </section>
        )}

        {user && !loading && !error && finished && (
          <section className="starting-check-card">
            <p className="starting-check-eyebrow">WHERE YOU START</p>
            <TextSizeControl />
            <h1>{answeredCount > 0 ? 'All done. Here is your plan.' : 'You can pick up where you left off.'}</h1>
            {aims.length === 0 ? (
              <p>There is nothing to show yet. You can go straight to practice.</p>
            ) : (
              <ul className="starting-check-aims">
                {aims.map((aim) => (
                  <li key={aim.topic}>
                    <strong>{aim.topic}</strong>
                    <span>{aim.sentence}</span>
                  </li>
                ))}
              </ul>
            )}
            <a className="starting-check-button" href={practiceHref ?? '/practice'}>
              {startHere ? `Start with ${startHere.topic}` : 'Go to practice'}
            </a>
            <p className="starting-check-note">You can change topic any time in practice.</p>
          </section>
        )}
      </div>
    </main>
  );
}
