import { useEffect, useMemo, useState, type FormEvent } from 'react';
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

type Persona = 'student' | 'parent' | 'teacher';
type Profile = {
  persona: Persona;
  fullName: string;
  age: number;
  primaryLevel: number;
  mathsPathway: 'standard' | 'foundation' | null;
  practiseAsStudent: boolean;
};
type ProfileForm = {
  persona: Persona;
  fullName: string;
  age: string;
  primaryLevel: number;
  mathsPathway: 'standard' | 'foundation';
  practiseAsStudent: boolean;
};

const rows = curriculum as CurriculumRow[];
function curriculumRowId(row: CurriculumRow): string {
  return `${row.subject}-${row.level}-${row.pathway}-${row.objective_code}`;
}
const blankForm: ProfileForm = {
  persona: 'student', fullName: '', age: '', primaryLevel: 1,
  mathsPathway: 'standard', practiseAsStudent: true,
};

export default function PracticePage() {
  const [auth, setAuth] = useState<Auth | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState<ProfileForm>(blankForm);
  const [curriculumId, setCurriculumId] = useState<string>('');
  const [activeCurriculumId, setActiveCurriculumId] = useState<string>('');
  const [question, setQuestion] = useState<Question | null>(null);
  const [attemptId, setAttemptId] = useState<string>('');
  const [curriculumTitle, setCurriculumTitle] = useState<string>('');
  const [answer, setAnswer] = useState<string>('');
  const [result, setResult] = useState<{ outcome: string; correctAnswer: string; steps: string[] } | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const topicRows = useMemo(() => {
    if (!profile) return [];
    const eligible = rows.filter((row) =>
      row.level === profile.primaryLevel &&
      (profile.primaryLevel < 5 || row.pathway === profile.mathsPathway)
    );
    const unique = new Map<string, CurriculumRow>();
    for (const row of eligible) {
      if (!unique.has(row.topic)) unique.set(row.topic, row);
    }
    return [...unique.values()].sort((a, b) => a.topic.localeCompare(b.topic));
  }, [profile]);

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
        if (!nextUser) {
          setProfile(null);
          setProfileReady(true);
          setEditingProfile(false);
        }
      });
    }).catch((cause: unknown) => {
      if (!active) return;
      setError(cause instanceof Error ? cause.message : 'Google sign-in is unavailable.');
      setAuthReady(true);
      setProfileReady(true);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setProfileReady(false);
    (async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch(`${API_BASE}/api/me/profile`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? 'Could not load your profile.');
        if (!active) return;
        const saved = data.profile as Profile | null;
        setProfileLoadFailed(false);
        setProfile(saved);
        if (saved) {
          setProfileForm({
            persona: saved.persona,
            fullName: saved.fullName,
            age: String(saved.age),
            primaryLevel: saved.primaryLevel,
            mathsPathway: saved.mathsPathway ?? 'standard',
            practiseAsStudent: saved.practiseAsStudent,
          });
        } else {
          setProfileForm({ ...blankForm, fullName: user.displayName ?? '' });
        }
      } catch (cause) {
        if (active) {
          setProfileLoadFailed(true);
          setError(cause instanceof Error ? cause.message : 'Could not load your profile.');
        }
      } finally {
        if (active) setProfileReady(true);
      }
    })();
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (!profile) return;
    setCurriculumId('');
    setActiveCurriculumId('');
    setQuestion(null);
    setResult(null);
    setAnswer('');
  }, [profile]);

  useEffect(() => {
    if (topicRows.length > 0 && !topicRows.some((row) => row.topic === curriculumId)) {
      setCurriculumId(topicRows[0]!.topic);
    }
  }, [topicRows, curriculumId]);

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

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const response = await fetch(`${API_BASE}/api/me/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          persona: profileForm.persona,
          fullName: profileForm.fullName.trim(),
          age: Number(profileForm.age),
          primaryLevel: profileForm.primaryLevel,
          mathsPathway: profileForm.primaryLevel >= 5 ? profileForm.mathsPathway : null,
          practiseAsStudent: profileForm.persona === 'student' || profileForm.practiseAsStudent,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Could not save your profile.');
      setProfile(data.profile as Profile);
      setEditingProfile(false);
      setQuestion(null);
      setResult(null);
      setAnswer('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your profile.');
    } finally {
      setLoading(false);
    }
  }

  async function loadNext() {
    if (!user || !profile) return;
    const matchingRows = rows.filter((item) =>
      item.level === profile?.primaryLevel &&
      (profile.primaryLevel < 5 || item.pathway === profile.mathsPathway) &&
      item.topic === curriculumId
    );
    if (!matchingRows.length) {
      setError('Choose a topic first.');
      return;
    }
    const row = matchingRows[Math.floor(Math.random() * matchingRows.length)]!;
    setLoading(true);
    setError('');
    setResult(null);
    setAnswer('');
    try {
      const token = await user.getIdToken();
      const id = curriculumRowId(row);
      setActiveCurriculumId(id);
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
    if (!activeCurriculumId) return;
    setLoading(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const response = await fetch(`${API_BASE}/api/practice/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ attemptId, curriculumId: activeCurriculumId, answer, question }),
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

  if (!authReady || (user && !profileReady)) {
    return <main className="practice-page"><p role="status">Loading your secure MEDHORA profile…</p></main>;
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

  if (user && profileLoadFailed) {
    return (
      <main className="practice-page">
        <section className="practice-auth-card">
          <h1>We could not load your profile</h1>
          <p>{error || 'Please check your connection and try again.'}</p>
          <button onClick={() => window.location.reload()}>Try again</button>
        </section>
      </main>
    );
  }

  if (!profile || editingProfile) {
    return (
      <main className="practice-page">
        <section className="practice-auth-card profile-card">
          <p className="eyebrow">A few details first</p>
          <h1>{profile ? 'Edit your profile' : 'Welcome to MEDHORA'}</h1>
          <p>Tell us how you will use MEDHORA. You can update these details later.</p>
          <form className="profile-form" onSubmit={saveProfile}>
            <label> I am a
              <select value={profileForm.persona} onChange={(event) => {
                const persona = event.target.value as Persona;
                setProfileForm((current) => ({ ...current, persona, practiseAsStudent: persona === 'student' }));
              }}>
                <option value="student">Student</option>
                <option value="parent">Parent</option>
                <option value="teacher">Teacher</option>
              </select>
            </label>
            <label>Full name
              <input required maxLength={100} value={profileForm.fullName} onChange={(event) => setProfileForm((current) => ({ ...current, fullName: event.target.value }))} />
            </label>
            <label>Age
              <input required type="number" min={5} max={120} step={1} value={profileForm.age} onChange={(event) => setProfileForm((current) => ({ ...current, age: event.target.value }))} />
            </label>
            <label>Primary level
              <select value={profileForm.primaryLevel} onChange={(event) => setProfileForm((current) => ({ ...current, primaryLevel: Number(event.target.value) }))}>
                {[1, 2, 3, 4, 5, 6].map((item) => <option key={item} value={item}>Primary {item}</option>)}
              </select>
            </label>
            {profileForm.primaryLevel >= 5 && (
              <label>Maths pathway
                <select value={profileForm.mathsPathway} onChange={(event) => setProfileForm((current) => ({ ...current, mathsPathway: event.target.value as 'standard' | 'foundation' }))}>
                  <option value="standard">Standard</option>
                  <option value="foundation">Foundation</option>
                </select>
              </label>
            )}
            {profileForm.persona !== 'student' && (
              <label className="profile-practise-choice">
                <input type="checkbox" checked={profileForm.practiseAsStudent} onChange={(event) => setProfileForm((current) => ({ ...current, practiseAsStudent: event.target.checked }))} />
                I also want to practise maths as a student
              </label>
            )}
            {error && <p className="practice-error" role="alert">{error}</p>}
            <button type="submit" disabled={loading}>{loading ? 'Saving…' : 'Save and continue'}</button>
            {profile && <button type="button" className="profile-cancel" onClick={() => setEditingProfile(false)}>Cancel</button>}
          </form>
        </section>
      </main>
    );
  }

  if (profile.persona !== 'student' && !profile.practiseAsStudent) {
    return (
      <main className="practice-page">
        <div className="practice-account">
          <span>Signed in as {profile.fullName}</span>
          <button className="practice-signout" onClick={() => setEditingProfile(true)}>Edit profile</button>
          <button className="practice-signout" onClick={handleSignOut} disabled={loading}>Sign out</button>
        </div>
        <section className="practice-auth-card">
          <p className="eyebrow">{profile.persona === 'parent' ? 'Parent space' : 'Teacher space'}</p>
          <h1>Your {profile.persona} view is coming soon</h1>
          <p>We are preparing this part of MEDHORA. You can update your profile or choose to practise maths as a student.</p>
          <button onClick={() => {
            setProfileForm((current) => ({ ...current, practiseAsStudent: true }));
            setEditingProfile(true);
          }}>Practise as a student</button>
        </section>
      </main>
    );
  }

  return (
    <main className="practice-page">
      <div className="practice-account">
        <span>Signed in as {profile.fullName} · Primary {profile.primaryLevel}{profile.mathsPathway ? ` · ${profile.mathsPathway === 'standard' ? 'Standard' : 'Foundation'}` : ''}</span>
        <button className="practice-signout" onClick={() => setEditingProfile(true)}>Edit profile</button>
        <button className="practice-signout" onClick={handleSignOut} disabled={loading}>Sign out</button>
      </div>
      <h1>Maths practice</h1>
      <p>Choose a topic from your saved level and pathway.</p>
      <div className="practice-controls">
        <label>
          Topic
          <select value={curriculumId} onChange={(event) => {
            setCurriculumId(event.target.value);
            setActiveCurriculumId('');
            setQuestion(null);
            setResult(null);
            setAnswer('');
          }}>
            {topicRows.map((topic) => (
              <option key={topic.topic} value={topic.topic}>
                {topic.topic}
              </option>
            ))}
          </select>
        </label>
        <button onClick={loadNext} disabled={loading || !curriculumId}>Start / Next question</button>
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
