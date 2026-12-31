import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle, signOutMedhora } from '../lib/firebase';
import p1 from '../../data/curriculum-p1.json';
import p2 from '../../data/curriculum-p2.json';
import p3 from '../../data/curriculum-p3.json';
import p4 from '../../data/curriculum-p4.json';
import p5s from '../../data/curriculum-p5-standard.json';
import p5f from '../../data/curriculum-p5-foundation.json';
import p6 from '../../data/curriculum-p6.json';

const curriculum = [...p1, ...p2, ...p3, ...p4, ...p5s, ...p5f, ...p6];
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

type CurriculumRow = {
  id?: string;
  subject: string;
  level: number;
  pathway: string;
  content_strand: string;
  sub_strand: string | null;
  topic: string;
  objective_code: string;
  objective_text: string;
};

type Question = {
  text: string;
  format: 'numeric' | 'multiple_choice';
  answer: string;
  steps: string[];
  difficulty: string;
  misconceptionTag: string;
  choices?: string[];
};

const rows = curriculum as CurriculumRow[];

function curriculumRowId(row: CurriculumRow): string {
  return `${row.subject}-${row.level}-${row.pathway}-${row.objective_code}`;
}

export default function PracticePage() {
  const [auth, setAuth] = useState<Auth | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [level, setLevel] = useState<number>(1);
  const [curriculumId, setCurriculumId] = useState<string>('');
  const [question, setQuestion] = useState<Question | null>(null);
  const [attemptId, setAttemptId] = useState<string>('');
  const [curriculumTitle, setCurriculumTitle] = useState<string>('');
  const [answer, setAnswer] = useState<string>('');
  const [result, setResult] = useState<{ outcome: string; correctAnswer: string; steps: string[] } | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const topics = useMemo(() => rows.filter((row) => row.level === level), [level]);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    getFirebaseAuth().then((firebaseAuth) => {
      if (!active) return;
      setAuth(firebaseAuth);
      unsubscribe = onAuthStateChanged(firebaseAuth, (nextUser) => {
        setUser(nextUser);
        setAuthReady(true);
        setError('');
      });
    }).catch((cause: unknown) => {
      if (!active) return;
      setError(cause instanceof Error ? cause.message : 'Google sign-in is unavailable.');
      setAuthReady(true);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (topics.length > 0 && !topics.some((row) => row.objective_code === curriculumId)) {
      setCurriculumId(topics[0]!.objective_code);
    }
  }, [topics, curriculumId]);

  async function handleSignIn() {
    if (!auth) return;
    setLoading(true);
    setError('');
    try {
      await signInWithGoogle(auth);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    if (!auth) return;
    setLoading(true);
    try {
      await signOutMedhora(auth);
      setQuestion(null);
      setResult(null);
      setAnswer('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign-out failed.');
    } finally {
      setLoading(false);
    }
  }

  async function loadNext() {
    if (!user) return;
    const row = rows.find((item) => item.objective_code === curriculumId && item.level === level);
    if (!row) {
      setError('Choose a topic first.');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    setAnswer('');
    try {
      const token = await user.getIdToken();
      const id = curriculumRowId(row);
      const response = await fetch(`${API_BASE}/api/practice/next?curriculumId=${encodeURIComponent(id)}&after=${Date.now()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Failed to load question.');
      setQuestion(data.question);
      setAttemptId(data.attemptId);
      setCurriculumTitle(data.curriculumTitle);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Failed to load question.');
    } finally {
      setLoading(false);
    }
  }

  async function checkAnswer() {
    if (!question || !attemptId || !user) return;
    const row = rows.find((item) => item.objective_code === curriculumId && item.level === level);
    if (!row) return;
    setLoading(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const id = curriculumRowId(row);
      const response = await fetch(`${API_BASE}/api/practice/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ attemptId, curriculumId: id, answer, question }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Failed to check answer.');
      setResult({ outcome: data.outcome, correctAnswer: data.correctAnswer, steps: data.steps });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Failed to check answer.');
    } finally {
      setLoading(false);
    }
  }

  if (!authReady) {
    return <main className="practice-page"><p role="status">Loading secure sign-in…</p></main>;
  }

  if (!user) {
    return (
      <main className="practice-page">
        <section className="practice-auth-card">
          <h1>Welcome to MEDHORA</h1>
          <p>Sign in with your Google account to start your maths practice.</p>
          <button onClick={handleSignIn} disabled={loading || !auth}>
            {loading ? 'Opening Google…' : 'Continue with Google'}
          </button>
          {error && <p className="practice-error" role="alert">{error}</p>}
          <p className="practice-auth-note">Your sign-in is handled securely by Google and Firebase.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="practice-page">
      <div className="practice-account">
        <span>Signed in as {user.displayName || user.email || 'Google account'}</span>
        <button className="practice-signout" onClick={handleSignOut} disabled={loading}>Sign out</button>
      </div>
      <h1>Practice</h1>
      <div className="practice-controls">
        <label>
          Level
          <select value={level} onChange={(event) => setLevel(Number(event.target.value))}>
            {[1, 2, 3, 4, 5, 6].map((item) => <option key={item} value={item}>Primary {item}</option>)}
          </select>
        </label>
        <label>
          Topic
          <select value={curriculumId} onChange={(event) => setCurriculumId(event.target.value)}>
            {topics.map((topic) => (
              <option key={topic.objective_code} value={topic.objective_code}>
                {topic.topic} ({topic.content_strand})
              </option>
            ))}
          </select>
        </label>
        <button onClick={loadNext} disabled={loading}>Start / Next question</button>
      </div>
      {error && <p className="practice-error" role="alert">{error}</p>}
      {question && (
        <section className="practice-question">
          <p className="practice-title">{curriculumTitle}</p>
          <p className="practice-difficulty">Difficulty: {question.difficulty}</p>
          <p className="practice-text">{question.text}</p>
          {question.format === 'multiple_choice' ? (
            <div className="practice-choices">
              {question.choices?.map((choice) => (
                <label key={choice}>
                  <input type="radio" name="choice" value={choice} checked={answer === choice} onChange={() => setAnswer(choice)} />
                  {choice}
                </label>
              ))}
            </div>
          ) : (
            <input className="practice-answer" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Your answer" />
          )}
          <button onClick={checkAnswer} disabled={loading || !answer.trim()}>Check</button>
          {result && (
            <div className="practice-result">
              <p className={result.outcome === 'correct' ? 'practice-correct' : 'practice-incorrect'}>
                {result.outcome === 'correct' ? 'Correct!' : 'Not quite.'}
              </p>
              {result.outcome !== 'correct' && <p>Correct answer: {result.correctAnswer}</p>}
              <ol className="practice-steps">{result.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
              <button onClick={loadNext} disabled={loading}>Next question</button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
