import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle, signOutMedhora } from '../lib/firebase';
import StudentAppShell from '../components/StudentAppShell';
import { medhoraRequest, type StudentSummary } from '../lib/api';
import '../styles/practice-options.css';
import p1 from '../../data/curriculum-p1.json';
import p2 from '../../data/curriculum-p2.json';
import p3 from '../../data/curriculum-p3.json';
import p4 from '../../data/curriculum-p4.json';
import p5s from '../../data/curriculum-p5-standard.json';
import p5f from '../../data/curriculum-p5-foundation.json';
import p6 from '../../data/curriculum-p6.json';

const curriculum = [...p1, ...p2, ...p3, ...p4, ...p5s, ...p5f, ...p6];
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

// How long a checked answer stays on screen before the next question loads.
const AUTO_NEXT_MS = 1500;
const AUTO_NEXT_STEPS_MS = 4000;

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

type StepTiming = 'wrong' | 'always' | 'end';
type PracticeMode = {
  id: 'quick' | 'quiz' | 'steps' | 'challenge' | 'timed';
  name: string;
  description: string;
  questionCount: number;
  stepsWhen: StepTiming;
  timeLimitSeconds: number | null;
};

// Each option uses the same /api/practice/next and /api/practice/answer
// endpoints. The differences are only what the page shows or times.
const practiceModes: PracticeMode[] = [
  {
    id: 'quick',
    name: 'Quick practice',
    description: 'A short mixed set of 3 questions.',
    questionCount: 3,
    stepsWhen: 'wrong',
    timeLimitSeconds: null,
  },
  {
    id: 'quiz',
    name: 'Quiz',
    description: '10 questions. Your score shows at the end.',
    questionCount: 10,
    stepsWhen: 'wrong',
    timeLimitSeconds: null,
  },
  {
    id: 'steps',
    name: 'Step by step',
    description: '3 questions. See the working in steps after each answer.',
    questionCount: 3,
    stepsWhen: 'always',
    timeLimitSeconds: null,
  },
  {
    id: 'challenge',
    name: 'Challenge',
    description: '3 questions. The working stays hidden until the end.',
    questionCount: 3,
    stepsWhen: 'end',
    timeLimitSeconds: null,
  },
  {
    id: 'timed',
    name: 'Timed drill',
    description: '3 questions with a 60-second time limit.',
    questionCount: 3,
    stepsWhen: 'wrong',
    timeLimitSeconds: 60,
  },
];

type ReviewItem = {
  text: string;
  outcome: string;
  correctAnswer: string;
  yourAnswer: string;
  steps: string[];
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
function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
function nextStepAdvice(mode: PracticeMode, correct: number, wrong: number): string {
  if (correct + wrong === 0) return 'No answers were checked this time. Practise again when you are ready.';
  if (wrong === 0) return 'Great work. Practise again, or choose another option for a different pace.';
  if (correct >= wrong) return 'Good work. Practise again to build your score, or choose another option.';
  if (mode.id === 'steps') return 'Keep going. Read the working in Step by step again, then practise again.';
  return 'Try Step by step to see the working, then practise again.';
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
  const [mode, setMode] = useState<PracticeMode | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [attemptId, setAttemptId] = useState<string>('');
  const [curriculumTitle, setCurriculumTitle] = useState<string>('');
  const [answer, setAnswer] = useState<string>('');
  const [result, setResult] = useState<{ outcome: string; correctAnswer: string; steps: string[] } | null>(null);
  const [questionNumber, setQuestionNumber] = useState<number>(0);
  const [sessionCorrect, setSessionCorrect] = useState<number>(0);
  const [sessionWrong, setSessionWrong] = useState<number>(0);
  const [sessionDone, setSessionDone] = useState<boolean>(false);
  const [review, setReview] = useState<ReviewItem[]>([]);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [summary, setSummary] = useState<StudentSummary | null>(null);
  const [summaryError, setSummaryError] = useState<string>('');
  const [summaryLoading, setSummaryLoading] = useState<boolean>(false);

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
    if (!user || !profile || (profile.persona !== 'student' && !profile.practiseAsStudent)) {
      setSummary(null);
      setSummaryError('');
      setSummaryLoading(false);
      return;
    }
    let active = true;
    setSummary(null);
    setSummaryLoading(true);
    setSummaryError('');
    medhoraRequest<StudentSummary>(user, '/api/me/summary')
      .then((data) => { if (active) setSummary(data); })
      .catch((cause: unknown) => { if (active) { setSummary(null); setSummaryError(cause instanceof Error ? cause.message : 'Could not load your learning summary.'); } })
      .finally(() => { if (active) setSummaryLoading(false); });
    return () => { active = false; };
  }, [user, profile]);

  function clearSession() {
    setMode(null);
    setActiveCurriculumId('');
    setQuestion(null);
    setAttemptId('');
    setResult(null);
    setAnswer('');
    setQuestionNumber(0);
    setSessionCorrect(0);
    setSessionWrong(0);
    setSessionDone(false);
    setReview([]);
    setTimeLeft(null);
    setError('');
  }

  useEffect(() => {
    if (!profile) return;
    setCurriculumId('');
    clearSession();
  }, [profile]);

  useEffect(() => {
    if (topicRows.length > 0 && !topicRows.some((row) => row.topic === curriculumId)) {
      setCurriculumId(topicRows[0]!.topic);
    }
  }, [topicRows, curriculumId]);

  const fetchQuestion = useCallback(async (topic: string, nextNumber: number) => {
    if (!user || !profile) return;
    const matching = rows.filter((item) =>
      item.level === profile.primaryLevel &&
      (profile.primaryLevel < 5 || item.pathway === profile.mathsPathway) &&
      item.topic === topic
    );
    if (!matching.length) {
      setError('Choose a topic first.');
      return;
    }
    const row = matching[Math.floor(Math.random() * matching.length)]!;
    setQuestionNumber(nextNumber);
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
      setQuestion(null);
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  // The timer for Timed drill runs only while a session is open.
  useEffect(() => {
    if (!mode || mode.timeLimitSeconds === null || sessionDone) {
      setTimeLeft(null);
      return;
    }
    setTimeLeft(mode.timeLimitSeconds);
    const timer = window.setInterval(() => {
      setTimeLeft((current) => (current === null ? null : Math.max(0, current - 1)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, sessionDone]);

  // End the session when the time limit reaches zero.
  useEffect(() => {
    if (mode && mode.timeLimitSeconds !== null && timeLeft === 0 && !sessionDone) {
      setResult(null);
      setSessionDone(true);
    }
  }, [timeLeft, mode, sessionDone]);

  // Load the next question by itself after the answer is checked.
  useEffect(() => {
    if (!result || !mode || sessionDone) return;
    const delay = mode.stepsWhen === 'always' ? AUTO_NEXT_STEPS_MS : AUTO_NEXT_MS;
    const timer = window.setTimeout(() => {
      if (questionNumber >= mode.questionCount) {
        setSessionDone(true);
      } else {
        void fetchQuestion(curriculumId, questionNumber + 1);
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [result, mode, sessionDone, questionNumber, curriculumId, fetchQuestion]);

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
      clearSession();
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
      clearSession();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your profile.');
    } finally {
      setLoading(false);
    }
  }

  function chooseTopic(topic: string) {
    setCurriculumId(topic);
    clearSession();
  }

  async function startSession(selected: PracticeMode) {
    if (!user || !profile || !curriculumId) return;
    clearSession();
    setMode(selected);
    await fetchQuestion(curriculumId, 1);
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
      const outcome = String(data.outcome);
      const checked = { outcome, correctAnswer: String(data.correctAnswer), steps: (data.steps ?? []) as string[] };
      setResult(checked);
      setReview((items) => [...items, {
        text: question.text,
        outcome,
        correctAnswer: checked.correctAnswer,
        yourAnswer: answer,
        steps: checked.steps,
      }]);
      if (outcome === 'correct') setSessionCorrect((count) => count + 1);
      else setSessionWrong((count) => count + 1);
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

  const levelLabel = `Primary ${profile.primaryLevel}`;
  const pathwayLabel = profile.mathsPathway ? (profile.mathsPathway === 'standard' ? 'Standard' : 'Foundation') : 'Common';
  const showStepsNow = mode !== null && result !== null && (
    mode.stepsWhen === 'always' ||
    (mode.stepsWhen === 'wrong' && result.outcome !== 'correct')
  );

  const practiceContent = (
    <div className="mh-practice-page">
      <div className="mh-page-heading">
        <p className="mh-eyebrow">MATHEMATICS · {levelLabel.toUpperCase()}</p>
        <h1>Practice</h1>
        <p>Choose a topic, then pick how you want to practise.</p>
      </div>
      <section className="mh-card mh-practice-card">
        <label className="mh-field-label" htmlFor="mh-topic-select">Topic</label>
        <select
          id="mh-topic-select"
          className="mh-topic-select"
          value={curriculumId}
          onChange={(event) => chooseTopic(event.target.value)}
        >
          {topicRows.map((topic) => <option key={topic.topic} value={topic.topic}>{topic.topic}</option>)}
        </select>
        <div className="mh-practice-meta">{levelLabel} · {pathwayLabel} · {curriculumId || 'Choose a topic'}</div>
        {error && <p className="mh-error" role="alert">{error}</p>}

        {!mode && (
          <div className="practice-options">
            <h2 className="practice-options-title">Choose how to practise</h2>
            <div className="practice-option-grid">
              {practiceModes.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="practice-option-card"
                  onClick={() => { void startSession(option); }}
                  disabled={loading || !curriculumId}
                >
                  <strong>{option.name}</strong>
                  <span>{option.description}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {mode && !sessionDone && (
          <div className="practice-session">
            <div className="mh-practice-top">
              <span>{mode.name} · {curriculumId}</span>
              <span className="mh-progress-label">Question {questionNumber} of {mode.questionCount}</span>
            </div>
            <div className="mh-practice-progress">
              <span style={{ width: `${(Math.max(questionNumber - 1, 0) / mode.questionCount) * 100}%` }} />
            </div>
            {mode.timeLimitSeconds !== null && timeLeft !== null && (
              <p className="practice-timer" role="timer">Time left: {formatTime(timeLeft)}</p>
            )}

            {question ? (
              <>
                <p className="mh-question-title">{curriculumTitle}</p>
                <p className="mh-question-text">{question.text}</p>
                {question.format === 'multiple_choice' ? (
                  <div className="mh-answer-choices">
                    {question.choices?.map((choice) => (
                      <label key={choice}>
                        <input
                          type="radio"
                          name="mh-answer"
                          value={choice}
                          checked={answer === choice}
                          disabled={!!result || loading}
                          onChange={() => setAnswer(choice)}
                        />
                        {choice}
                      </label>
                    ))}
                  </div>
                ) : (
                  <input
                    className="mh-answer-input"
                    aria-label="Your answer"
                    value={answer}
                    disabled={!!result || loading}
                    onChange={(event) => setAnswer(event.target.value)}
                    placeholder="Type your answer"
                  />
                )}
                {!result && (
                  <button
                    className="mh-button-primary"
                    onClick={() => { void checkAnswer(); }}
                    disabled={loading || !answer.trim()}
                  >
                    {loading ? 'Checking…' : 'Check my answer'}
                  </button>
                )}
                {result && (
                  <div className={result.outcome === 'correct' ? 'mh-feedback is-correct' : 'mh-feedback is-review'}>
                    <strong>{result.outcome === 'correct' ? 'That is correct!' : 'Not quite.'}</strong>
                    <p>Correct answer: {result.correctAnswer}</p>
                    {showStepsNow && result.steps.length > 0 && (
                      <ol>
                        {result.steps.map((step, index) => <li key={index}>{step}</li>)}
                      </ol>
                    )}
                    {mode.stepsWhen === 'end' && (
                      <p className="practice-next-note">The working for this question shows at the end.</p>
                    )}
                    <p className="practice-next-note">The next question loads by itself.</p>
                  </div>
                )}
              </>
            ) : loading ? (
              <p role="status" className="practice-loading">Loading a question…</p>
            ) : (
              <div className="mh-practice-empty">
                <p>We could not load a question.</p>
                <button className="mh-outline-button" onClick={() => { void fetchQuestion(curriculumId, questionNumber || 1); }}>Try again</button>
              </div>
            )}

            <div className="mh-practice-actions">
              <button className="mh-outline-button" onClick={clearSession}>Choose another option</button>
            </div>
          </div>
        )}

        {mode && sessionDone && (
          <div className="practice-summary">
            <div className="mh-practice-top">
              <span>{mode.name} · {curriculumId}</span>
              <span className="mh-progress-label">Session complete</span>
            </div>
            <h2>Session complete</h2>
            <p className="practice-summary-counts">Right: {sessionCorrect} · Wrong: {sessionWrong}</p>
            {mode.id === 'quiz' && (
              <p>Your score: {sessionCorrect} of {sessionCorrect + sessionWrong}</p>
            )}
            <p>{nextStepAdvice(mode, sessionCorrect, sessionWrong)}</p>
            {mode.stepsWhen === 'end' && review.length > 0 && (
              <div className="practice-review">
                <h3>Working for each question</h3>
                {review.map((item, index) => (
                  <div className="practice-review-item" key={index}>
                    <strong>{index + 1}. {item.text}</strong>
                    <p>{item.outcome === 'correct' ? 'Your answer was correct.' : `Correct answer: ${item.correctAnswer}`}</p>
                    {item.steps.length > 0 && (
                      <ol>
                        {item.steps.map((step, stepIndex) => <li key={stepIndex}>{step}</li>)}
                      </ol>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="practice-summary-actions">
              <button className="mh-button-primary" onClick={() => { void startSession(mode); }} disabled={loading}>Practise again</button>
              <button className="mh-outline-button" onClick={clearSession}>Choose another option</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );

  return (
    <StudentAppShell
      user={user}
      profile={profile}
      topicRows={topicRows}
      curriculumId={curriculumId}
      onTopicChange={chooseTopic}
      summary={summary}
      summaryError={summaryError}
      summaryLoading={summaryLoading}
      onEditProfile={() => setEditingProfile(true)}
      onSignOut={handleSignOut}
      practiceContent={practiceContent}
    />
  );
}
