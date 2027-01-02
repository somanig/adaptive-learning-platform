import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle, signOutMedhora } from '../lib/firebase';
import { PRIVACY_PATH, TERMS_PATH } from '../lib/legal';
import StudentAppShell from '../components/StudentAppShell';
import { GuardianDashboard } from '../components/GuardianDashboard';
import { StudentConsentGate } from '../components/StudentConsentGate';
import TopicVideo from '../components/TopicVideo';
import { medhoraRequest, type DailyTask, type StudentProgress, type StudentSummary, type WorkedExample as WorkedExampleData } from '../lib/api';
import QuestionDiagramView from '../components/QuestionDiagram';
import ReportQuestionButton from '../components/ReportQuestionButton';
import ReadAloudButton from '../components/ReadAloudButton';
import DoubtBox from '../components/DoubtBox';
import SpokenAnswerButton from '../components/SpokenAnswerButton';
import TextSizeControl from '../components/TextSizeControl';
import WorkedExample from '../components/WorkedExample';
import type { QuestionDiagram } from '../../shared/questionDiagram';
import type { StepFeedback } from '../../shared/stepFeedback';
import { fetchConsentStatus, type ConsentStatus } from '../lib/guardianApi';
import { practiceMethods, presentPracticeQuestion, type PracticeMethod } from '../lib/practiceMethods';
import {
  MAX_ANSWER_DRAFT,
  clearPracticePlace,
  readPracticePlace,
  savePracticePlace,
  type PracticePlace,
} from '../lib/practiceResume';
import '../styles/practice-options.css';
import { TutorHint } from '../components/TutorHint';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

// How long a checked answer stays on screen before the next question loads.
const AUTO_NEXT_MS = 5000;
const AUTO_NEXT_STEPS_MS = 8000;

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
  diagram?: QuestionDiagram;
};

type PracticeMode = PracticeMethod;

type AnswerResult = {
  outcome: 'correct' | 'incorrect';
  correctAnswer: string;
  steps: string[];
  pointsAwarded: number;
  /** True while the answer is still withheld and the child may try again. */
  retry: boolean;
  tries: number;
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
};

function curriculumRowId(row: CurriculumRow): string {
  return `${row.subject}-${row.level}-${row.pathway}-${row.objective_code}`;
}
// The step and hint come from the answer route. Anything unexpected is dropped
// rather than rendered, so a broken reply cannot show a half-made message.
function readStepFeedbackFrom(data: Record<string, unknown>): StepFeedback | null {
  const raw = data.stepFeedback;
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Partial<StepFeedback>;
  if (typeof value.stepIndex !== 'number' || typeof value.stepCount !== 'number' || typeof value.hint !== 'string') {
    return null;
  }
  return {
    stepIndex: value.stepIndex,
    stepCount: value.stepCount,
    stepText: typeof value.stepText === 'string' && value.stepText.trim() !== '' ? value.stepText : null,
    hint: value.hint,
    stoppedAtStep: typeof value.stoppedAtStep === 'number' ? value.stoppedAtStep : null,
  };
}

function nextStepAdvice(mode: PracticeMode, correct: number, wrong: number): string {
  if (correct + wrong === 0) return 'No answers were checked this time. Practise again when you are ready.';
  if (wrong === 0) return 'Great work. Practise again, or choose another option for a different pace.';
  if (correct >= wrong) return 'Good work. Practise again to build your score, or choose another option.';
  if (mode.id === 'guided') return 'Keep going. Use the hints and worked steps, then practise again.';
  return 'Try Guided learning for hints and worked steps, then practise again.';
}

const blankForm: ProfileForm = {
  persona: 'student', fullName: '', age: '', primaryLevel: 1,
  mathsPathway: 'standard',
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
  // A step on the next steps page links here with ?topic=..., so the child lands
  // on the topic the step named.
  const requestedTopic = useMemo(
    () => new URLSearchParams(window.location.search).get('topic') ?? '',
    [],
  );
  // The starting check links here with ?method=..., so practice starts at the
  // support level the learning engine placed for that objective (TASK-057).
  const requestedMethod = useMemo(
    () => new URLSearchParams(window.location.search).get('method') ?? '',
    [],
  );
  const autoStarted = useRef(false);
  const [mode, setMode] = useState<PracticeMode | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [attemptId, setAttemptId] = useState<string>('');
  const [curriculumTitle, setCurriculumTitle] = useState<string>('');
  const [answer, setAnswer] = useState<string>('');
  const [result, setResult] = useState<AnswerResult | null>(null);
  // The step and hint stay on screen while the child tries the question again.
  const [feedback, setFeedback] = useState<StepFeedback | null>(null);
  const answerInput = useRef<HTMLInputElement | null>(null);
  const questionHeading = useRef<HTMLHeadingElement | null>(null);
  const feedbackPanel = useRef<HTMLDivElement | null>(null);
  const [guidedStepIndex, setGuidedStepIndex] = useState(0);
  const [doubtOpen, setDoubtOpen] = useState(false);
  const [questionNumber, setQuestionNumber] = useState<number>(0);
  const [sessionCorrect, setSessionCorrect] = useState<number>(0);
  const [sessionWrong, setSessionWrong] = useState<number>(0);
  const [sessionDone, setSessionDone] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [summary, setSummary] = useState<StudentSummary | null>(null);
  const [workedExample, setWorkedExample] = useState<WorkedExampleData | null>(null);
  const [pendingMethod, setPendingMethod] = useState<PracticeMode | null>(null);
  const [adaptiveReason, setAdaptiveReason] = useState<{ reason: string; topic: string; ruleId: string } | null>(null);
  const [summaryError, setSummaryError] = useState<string>('');
  const [summaryLoading, setSummaryLoading] = useState<boolean>(false);
  const [progress, setProgress] = useState<StudentProgress | null>(null);
  const [progressLoading, setProgressLoading] = useState<boolean>(false);
  const [daily, setDaily] = useState<DailyTask | null>(null);
  const [dailyLoading, setDailyLoading] = useState<boolean>(false);
  const [curriculumRows, setCurriculumRows] = useState<CurriculumRow[]>([]);
  const [place, setPlace] = useState<PracticePlace | null>(null);
  const [pauseNote, setPauseNote] = useState<string>('');
  const placeLoaded = useRef(false);

  const topicRows = useMemo(() => {
    if (!profile) return [];
    const eligible = curriculumRows.filter((row) =>
      row.level === profile.primaryLevel &&
      (profile.primaryLevel < 5 || row.pathway === profile.mathsPathway)
    );
    const unique = new Map<string, CurriculumRow>();
    for (const row of eligible) {
      if (!unique.has(row.topic)) unique.set(row.topic, row);
    }
    return [...unique.values()].sort((a, b) => a.topic.localeCompare(b.topic));
  }, [profile, curriculumRows]);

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

  const [consentStatus, setConsentStatus] = useState<ConsentStatus | null>(null);
  const [consentChecking, setConsentChecking] = useState(false);
  const [consentProblem, setConsentProblem] = useState<string | null>(null);

  const refreshConsentStatus = useCallback(() => {
    if (!user || !profile || profile.persona !== 'student') {
      setConsentStatus(null);
      setConsentProblem(null);
      return;
    }
    setConsentChecking(true);
    fetchConsentStatus(user)
      .then((data) => {
        if (typeof data?.active === 'boolean') {
          setConsentStatus(data);
          setConsentProblem(null);
          return;
        }
        setConsentProblem('We could not read the consent setting for this account yet.');
      })
      .catch(() => {
        // Fail closed: an unreadable consent check never opens practice. A status
        // already confirmed earlier in this session is kept, so a short network
        // blip does not lock a child out.
        setConsentProblem('We could not check the consent setting just now.');
      })
      .finally(() => setConsentChecking(false));
  }, [user, profile]);

  useEffect(() => {
    refreshConsentStatus();
  }, [refreshConsentStatus]);

  useEffect(() => {
    if (!user || !profile || profile.persona !== 'student') {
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

  useEffect(() => {
    if (!user || !profile || profile.persona !== 'student') {
      setProgress(null);
      setProgressLoading(false);
      setDaily(null);
      setDailyLoading(false);
      return;
    }
    let active = true;
    setProgressLoading(true);
    medhoraRequest<StudentProgress>(user, '/api/me/progress')
      .then((data) => {
        if (!active) return;
        // Tolerate an older API that does not serve progress yet.
        const objectives = Array.isArray(data?.objectives) ? data.objectives : [];
        const revisitPrompts = Array.isArray(data?.revisitPrompts) ? data.revisitPrompts : [];
        setProgress({ objectives, revisitPrompts });
      })
      .catch(() => { if (active) setProgress(null); })
      .finally(() => { if (active) setProgressLoading(false); });
    setDailyLoading(true);
    medhoraRequest<DailyTask>(user, '/api/me/daily')
      .then((data) => {
        if (!active) return;
        setDaily(Array.isArray(data?.focuses) ? data : null);
      })
      .catch(() => { if (active) setDaily(null); })
      .finally(() => { if (active) setDailyLoading(false); });
    return () => { active = false; };
  }, [user, profile]);

  useEffect(() => {
    if (!user || !profile || profile.persona !== 'student') {
      setCurriculumRows([]);
      return;
    }
    let active = true;
    setCurriculumRows([]);
    medhoraRequest<{ rows: CurriculumRow[] }>(user, '/api/me/curriculum')
      .then((data) => { if (active) setCurriculumRows(Array.isArray(data.rows) ? data.rows : []); })
      .catch(() => { if (active) setCurriculumRows([]); });
    return () => { active = false; };
  }, [user, profile]);

  function clearSession() {
    setMode(null);
    setWorkedExample(null);
    setPendingMethod(null);
    setAdaptiveReason(null);
    setActiveCurriculumId('');
    setQuestion(null);
    setAttemptId('');
    setResult(null);
    setFeedback(null);
    setAnswer('');
    setGuidedStepIndex(0);
    setQuestionNumber(0);
    setSessionCorrect(0);
    setSessionWrong(0);
    setSessionDone(false);
    setError('');
  }

  function resumeLesson() {
    if (!place) return;
    const saved = practiceMethods.find((option) => option.id === place.method);
    if (!saved) {
      setPlace(null);
      return;
    }
    setPauseNote('');
    setCurriculumId(place.topic);
    setActiveCurriculumId(place.curriculumId);
    setCurriculumTitle(place.topic);
    setMode(saved);
    setQuestion(place.question);
    setAttemptId(place.attemptId);
    setQuestionNumber(place.questionNumber);
    setGuidedStepIndex(place.guidedStep);
    setAnswer(place.answerDraft);
    setResult(null);
    setError('');
    setSessionCorrect(0);
    setSessionWrong(0);
    setSessionDone(false);
    setPlace(null);
  }

  async function pauseLesson() {
    if (!user || !mode || !attemptId) return;
    try {
      const saved = await savePracticePlace(user, {
        attemptId,
        method: mode.id,
        questionNumber,
        guidedStep: guidedStepIndex,
        answerDraft: answer.slice(0, MAX_ANSWER_DRAFT),
      });
      if (!saved) {
        setPauseNote('We could not save your place yet. You can keep going here.');
        return;
      }
      const stored = await readPracticePlace(user).catch(() => null);
      clearSession();
      setPlace(stored);
      setPauseNote('Lesson paused. Your place is saved for later.');
    } catch {
      setPauseNote('We could not save your place yet. You can keep going here.');
    }
  }

  function discardPlace() {
    if (user) void clearPracticePlace(user).catch(() => {});
    setPlace(null);
    setPauseNote('');
  }

  useEffect(() => {
    if (!profile) return;
    setCurriculumId(requestedTopic);
    clearSession();
  }, [profile, requestedTopic]);

  useEffect(() => {
    if (topicRows.length > 0 && !topicRows.some((row) => row.topic === curriculumId)) {
      setCurriculumId(topicRows[0]!.topic);
    }
  }, [topicRows, curriculumId]);
  // The pause and resume place is read once per visit, so a reload keeps the
  // task the child had open, the hints shown and the answer they had typed.
  useEffect(() => {
    if (!user || !profile || placeLoaded.current) return;
    placeLoaded.current = true;
    let active = true;
    readPracticePlace(user)
      .then((saved) => { if (active && saved) setPlace(saved); })
      .catch(() => {});
    return () => { active = false; };
  }, [user, profile]);

  // Save the place while a question is open. The timer restarts on each change,
  // so typing does not send a request per keystroke.
  useEffect(() => {
    if (!user || !mode || !attemptId || result || sessionDone) return;
    const timer = window.setTimeout(() => {
      savePracticePlace(user, {
        attemptId,
        method: mode.id,
        questionNumber,
        guidedStep: guidedStepIndex,
        answerDraft: answer.slice(0, MAX_ANSWER_DRAFT),
      }).catch(() => {});
    }, 700);
    return () => window.clearTimeout(timer);
  }, [user, mode, attemptId, questionNumber, guidedStepIndex, answer, result, sessionDone]);

  // A finished lesson leaves nothing to resume.
  useEffect(() => {
    if (!user || !sessionDone) return;
    void clearPracticePlace(user).catch(() => {});
    setPlace(null);
  }, [user, sessionDone]);


  const fetchQuestion = useCallback(async (topic: string, nextNumber: number, methodId: PracticeMode['id']) => {
    if (!user || !profile) return;
    const matching = curriculumRows.filter((item) =>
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
    setFeedback(null);
    setAnswer('');
    setGuidedStepIndex(methodId === 'guided' ? 1 : 0);
    try {
      const token = await user.getIdToken();
      const id = curriculumRowId(row);
      setActiveCurriculumId(id);
      const response = await fetch(`${API_BASE}/api/practice/next?curriculumId=${encodeURIComponent(id)}&method=${encodeURIComponent(methodId)}&after=${Date.now()}`, {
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
  }, [user, profile, curriculumRows]);

  // Load the next question by itself after the answer is checked.
  useEffect(() => {
    if (!result || !mode || sessionDone) return;
    // A wrong first answer waits for the child: the next question only loads
    // after they try again or choose another option. An open doubt box holds the
    // next question too, so a question being written is never swapped away.
    if (result.retry || doubtOpen) return;
    const delay = mode.stepsWhen === 'always' ? AUTO_NEXT_STEPS_MS : AUTO_NEXT_MS;
    const timer = window.setTimeout(() => {
      if (questionNumber >= mode.questionCount) {
        setSessionDone(true);
      } else {
        void fetchQuestion(curriculumId, questionNumber + 1, mode.id);
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [result, mode, sessionDone, questionNumber, curriculumId, fetchQuestion, doubtOpen]);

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
          practiseAsStudent: profileForm.persona === 'student',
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

  async function loadWorkedExample(topic: string): Promise<WorkedExampleData | null> {
    if (!user) return null;
    try {
      const data = await medhoraRequest<WorkedExampleData>(
        user,
        `/api/me/worked-example?topic=${encodeURIComponent(topic)}`,
      );
      return data && Array.isArray(data.steps) && data.steps.length > 0 ? data : null;
    } catch {
      // No stored example must never block practice.
      return null;
    }
  }

  async function startSession(selected: PracticeMode) {
    if (!user || !profile || !curriculumId) return;
    clearSession();
    setPendingMethod(selected);
    setLoading(true);
    const example = await loadWorkedExample(curriculumId);
    setLoading(false);
    if (example) {
      setWorkedExample(example);
      return;
    }
    await beginQuestions(selected);
  }

  async function beginQuestions(selected: PracticeMode) {
    setWorkedExample(null);
    setPendingMethod(null);
    setMode(selected);
    await fetchQuestion(curriculumId, 1, selected.id);
  }

  useEffect(() => {
    if (autoStarted.current || !profile || !curriculumId || mode || !requestedMethod) return;
    const method = practiceMethods.find((entry) => entry.id === requestedMethod);
    if (!method) return;
    autoStarted.current = true;
    void startSession(method);
    // startSession is rebuilt on each render; the ref keeps the start to once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, curriculumId, mode, requestedMethod]);
  async function startAdaptive() {
    if (!user || !profile) return;
    clearSession();
    setLoading(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const response = await fetch(`${API_BASE}/api/practice/next?adaptive=1&method=independent&after=${Date.now()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Failed to load your next step.');
      const method = practiceMethods.find((option) => option.id === 'independent') ?? practiceMethods[0]!;
      setMode(method);
      setActiveCurriculumId(String(data.curriculumId ?? ''));
      setCurriculumTitle(String(data.curriculumTitle ?? ''));
      setQuestion(data.question as Question);
      setAttemptId(String(data.attemptId ?? ''));
      setQuestionNumber(1);
      setGuidedStepIndex(0);
      setAdaptiveReason(data.adaptive
        ? { reason: String(data.adaptive.reason), topic: String(data.adaptive.objective?.topic ?? ''), ruleId: String(data.adaptive.ruleId) }
        : null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Failed to load your next step.');
    } finally {
      setLoading(false);
    }
  }

  // A spoken answer arrives as text, so it can be checked straight away without
  // waiting for the answer box to finish updating.
  async function checkAnswer(spokenAnswer?: string) {
    if (!question || !attemptId || !user) return;
    if (!activeCurriculumId) return;
    setLoading(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const response = await fetch(`${API_BASE}/api/practice/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ attemptId, curriculumId: activeCurriculumId, answer: spokenAnswer ?? answer, question }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Failed to check answer.');
      const outcome: 'correct' | 'incorrect' = String(data.outcome) === 'correct' ? 'correct' : 'incorrect';
      const pointsAwarded = Number(data.pointsAwarded ?? 0);
      const stepFeedback = readStepFeedbackFrom(data);
      const checked: AnswerResult = {
        outcome,
        correctAnswer: typeof data.correctAnswer === 'string' ? data.correctAnswer : '',
        steps: Array.isArray(data.steps) ? (data.steps as string[]) : [],
        pointsAwarded,
        retry: data.retry === true,
        tries: Number(data.tries ?? 1),
      };
      setResult(checked);
      setFeedback(checked.retry ? stepFeedback : null);
      // The wallet lives in the app shell, so tell it that points may have changed.
      if (pointsAwarded > 0) window.dispatchEvent(new Event('medhora:points-changed'));
      // The first answer decides the score, so a retry never changes it.
      if (!data.duplicate && checked.tries <= 1) {
        if (outcome === 'correct') setSessionCorrect((count) => count + 1);
        else setSessionWrong((count) => count + 1);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Failed to check answer.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (attemptId) questionHeading.current?.focus();
  }, [attemptId]);

  useEffect(() => {
    if (result) feedbackPanel.current?.focus();
  }, [result]);

  // Try the same question again: the answer box reopens and the step and hint
  // stay on screen. The answer is still not shown.
  function tryAgain() {
    setResult(null);
    setAnswer('');
    window.setTimeout(() => answerInput.current?.focus(), 0);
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
          <p className="practice-auth-note">
            By continuing you agree to the <a href={TERMS_PATH}>terms of use</a> and the <a href={PRIVACY_PATH}>privacy notice</a>.
          </p>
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
                setProfileForm((current) => ({ ...current, persona }));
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
            {error && <p className="practice-error" role="alert">{error}</p>}
            <button type="submit" disabled={loading}>{loading ? 'Saving…' : 'Save and continue'}</button>
            {profile && <button type="button" className="profile-cancel" onClick={() => setEditingProfile(false)}>Cancel</button>}
          </form>
        </section>
      </main>
    );
  }

  if (profile.persona === 'parent') {
    return <GuardianDashboard user={user} onSignOut={handleSignOut} />;
  }

  if (profile.persona === 'teacher') {
    return (
      <main className="practice-page">
        <div className="practice-account">
          <span>Signed in as {profile.fullName}</span>
          <button className="practice-signout" onClick={() => setEditingProfile(true)}>Edit profile</button>
          <button className="practice-signout" onClick={handleSignOut} disabled={loading}>Sign out</button>
        </div>
        <section className="practice-auth-card">
          <p className="eyebrow">Teacher space</p>
          <h1>Teacher workspace</h1>
          <p>Your teacher workspace is separate from student practice. Open it to check your teacher access.</p>
          <a className="button-primary" href="/teacher">Open teacher workspace</a>
        </section>
      </main>
    );
  }

  if (profile.persona === 'student' && consentStatus?.active !== true) {
    return (
      <StudentConsentGate
        linkCode={consentStatus?.linkCode ?? null}
        checking={consentChecking}
        problem={consentProblem}
        onRefresh={refreshConsentStatus}
        onSignOut={handleSignOut}
      />
    );
  }

  const levelLabel = `Primary ${profile.primaryLevel}`;
  const pathwayLabel = profile.mathsPathway ? (profile.mathsPathway === 'standard' ? 'Standard' : 'Foundation') : 'Common';
  const showStepsNow = mode !== null && result !== null && (
    mode.stepsWhen === 'always' ||
    (mode.stepsWhen === 'wrong' && result.outcome !== 'correct')
  );
  // The answer box closes once the answer may be shown. While a retry is open
  // the box stays open and the step and hint stay on screen.
  const answerLocked = result !== null && !result.retry;
  const retrying = result === null && feedback !== null;
  const presentation = mode && question
    ? presentPracticeQuestion(question, mode.id, curriculumId)
    : null;

  const practiceContent = (
    <div className="mh-practice-page">
      <div className="mh-page-heading">
        <p className="mh-eyebrow">MATHEMATICS · {levelLabel.toUpperCase()}</p>
        <h1>Practice</h1>
        <p>Choose a topic, then pick how you want to practise.</p>
        <TextSizeControl className="practice-textsize" />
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
        <TopicVideo level={profile.primaryLevel} pathway={profile.mathsPathway} topic={curriculumId} />
        {error && <p className="mh-error" role="alert">{error}</p>}

        {pauseNote && <p className="practice-pause-note" role="status">{pauseNote}</p>}

        {!mode && !sessionDone && place && (
          <div className="practice-resume-card">
            <h2 className="practice-resume-title">Pick up where you left off</h2>
            <p className="practice-resume-place">
              {place.topic} · Question {place.questionNumber}
            </p>
            {place.guidedStep > 0 && <p>Your hint steps are saved.</p>}
            {place.answerDraft && (
              <p className="practice-resume-draft">Your answer so far: <strong>{place.answerDraft}</strong></p>
            )}
            <div className="practice-resume-actions">
              <button className="mh-button-primary" type="button" onClick={resumeLesson}>Continue lesson</button>
              <button className="mh-outline-button" type="button" onClick={discardPlace}>Start something else</button>
            </div>
          </div>
        )}

        {!mode && workedExample && pendingMethod && (
          <WorkedExample example={workedExample} onStart={() => { void beginQuestions(pendingMethod); }} />
        )}

        {!mode && !workedExample && (
          <div className="practice-options">
<button
              type="button"
              className="practice-adaptive"
              onClick={() => { void startAdaptive(); }}
              disabled={loading}
            >
              <strong>Next for me</strong>
              <span>The engine picks what to practise from your saved work, and tells you why.</span>
            </button>
            <h2 className="practice-options-title">Choose how to practise</h2>
            <div className="practice-option-grid">
              {practiceMethods.map((option) => (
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
            {adaptiveReason && (
              <p className="practice-adaptive-reason" role="status">
                <span>Why this work</span> {adaptiveReason.reason}
              </p>
            )}
            <div className="mh-practice-top">
              <span>{mode.name} · {curriculumId}</span>
              <span className="mh-progress-label">Question {questionNumber} of {mode.questionCount}</span>
            </div>
            <div
              className="mh-practice-progress"
              role="progressbar"
              aria-label="Practice progress"
              aria-valuemin={0}
              aria-valuemax={mode.questionCount}
              aria-valuenow={questionNumber}
              aria-valuetext={`Question ${questionNumber} of ${mode.questionCount}`}
            >
              <span style={{ width: `${(questionNumber / mode.questionCount) * 100}%` }} />
            </div>
            {question ? (
              <>
                <p className="mh-question-title">{curriculumTitle}</p>
                {presentation?.visualModel && (
                  <div className={`practice-visual-model is-${presentation.visualModel.kind}`} aria-label={presentation.visualModel.title}>
                    <strong className="practice-visual-title">{presentation.visualModel.title}</strong>
                    <div className="practice-visual-pair">
                      <div><span>First part</span><strong>{presentation.visualModel.left}</strong></div>
                      <span className="practice-balance-equals" aria-hidden="true">↔</span>
                      <div><span>Related part</span><strong>{presentation.visualModel.right}</strong></div>
                    </div>
                    <p>{presentation.visualModel.explanation}</p>
                  </div>
                )}
                {question.diagram && <QuestionDiagramView diagram={question.diagram} />}
                <h2 className="mh-question-text" id="practice-question" ref={questionHeading} tabIndex={-1}>{presentation?.prompt ?? question.text}</h2>
                <ReadAloudButton text={presentation?.prompt ?? question.text} />
                {attemptId && <ReportQuestionButton user={user} itemId={attemptId} />}
                {presentation?.hint && <p className="practice-method-hint"><strong>Try this:</strong> {presentation.hint}</p>}
                {!result && mode.id === 'guided' && question.steps.length > 0 && (
                  <div className="practice-guided-steps" aria-live="polite">
                    <strong>Work through the steps</strong>
                    <ol>
                      {question.steps.slice(0, guidedStepIndex).map((step, index) => <li key={index}>{step}</li>)}
                    </ol>
                    {guidedStepIndex < question.steps.length && (
                      <button
                        type="button"
                        className="mh-outline-button"
                        onClick={() => setGuidedStepIndex((current) => Math.min(current + 1, question.steps.length))}
                      >
                        Show next step ({guidedStepIndex + 1} of {question.steps.length})
                      </button>
                    )}
                  </div>
                )}
                {presentation?.methodTask && <p className="practice-method-task">{presentation.methodTask}</p>}
                {presentation?.learnerClaim && <p className="practice-learner-claim"><strong>Learner’s claim:</strong> {presentation.learnerClaim}</p>}
                {!result && presentation?.secondStrategy && (
                  <p className="practice-second-strategy"><strong>Another way to solve it:</strong> {presentation.secondStrategy}</p>
                )}
                {question.format === 'multiple_choice' ? (
                  <div className="mh-answer-choices">
                    {question.choices?.map((choice) => (
                      <label key={choice}>
                        <input
                          type="radio"
                          name="mh-answer"
                          value={choice}
                          checked={answer === choice}
                          disabled={answerLocked || loading}
                          onChange={() => setAnswer(choice)}
                        />
                        {choice}
                      </label>
                    ))}
                  </div>
                ) : (
                  <input
                    ref={answerInput}
                    className="mh-answer-input"
                    aria-label="Your answer"
                    aria-describedby="practice-question"
                    value={answer}
                    disabled={answerLocked || loading}
                    onChange={(event) => setAnswer(event.target.value)}
                    placeholder="Type your answer"
                  />
                )}
                {question.format === 'numeric' && !answerLocked && (
                  <SpokenAnswerButton
                    expectedAnswer={question.answer}
                    disabled={loading}
                    onAnswer={(heard) => { setAnswer(heard); void checkAnswer(heard); }}
                  />
                )}
                {!answerLocked && (
                  <button
                    className="mh-button-primary"
                    onClick={() => { void checkAnswer(); }}
                    disabled={loading || !answer.trim()}
                  >
                    {loading ? 'Checking…' : retrying ? 'Check my second try' : 'Check my answer'}
                  </button>
                )}
                {result?.retry && (
                  <div role="status" aria-live="polite" className="mh-feedback is-review" ref={feedbackPanel} tabIndex={-1}>
                    <strong>Not quite.</strong>
                    {feedback ? (
                      <>
                        <p className="practice-step-line">
                          Look at step {feedback.stepIndex} of {feedback.stepCount}
                          {feedback.stoppedAtStep !== null ? ' — you finished the step before it.' : '.'}
                        </p>
                        {feedback.stepText && <p className="practice-step-text">{feedback.stepText}</p>}
                        <p className="practice-step-hint"><strong>Try this:</strong> {feedback.hint}</p>
                      </>
                    ) : (
                      <p>Read the question once more, then try it again.</p>
                    )}
                    <button type="button" className="mh-button-primary" onClick={tryAgain} disabled={loading}>
                      Try again
                    </button>
                    {user && attemptId && <TutorHint user={user} attemptId={attemptId} />}
                    <p className="practice-next-note">You can try this question once more. The answer is not shown yet.</p>
                  </div>
                )}
                {result && !result.retry && (
                  <div role="status" aria-live="polite" className={result.outcome === 'correct' ? 'mh-feedback is-correct' : 'mh-feedback is-review'} ref={feedbackPanel} tabIndex={-1}>
                    <strong>
                      {result.outcome === 'correct'
                        ? (result.tries > 1 ? 'Well done — you got it on your second try!' : 'That is correct!')
                        : 'Not quite.'}
                    </strong>
                    {result.correctAnswer !== '' && <p>Correct answer: {result.correctAnswer}</p>}
                    {result.pointsAwarded > 0 && (
                      <p className="practice-points-note">+{result.pointsAwarded} points added to your wallet.</p>
                    )}
                    {showStepsNow && result.steps.length > 0 && (
                      <ol>
                        {result.steps.map((step, index) => <li key={index}>{step}</li>)}
                      </ol>
                    )}

                    {presentation?.reflectionPrompt && <p className="practice-reflection-prompt"><strong>Think back:</strong> {presentation.reflectionPrompt}</p>}
                    <p className="practice-next-note">The next question loads automatically after a short pause.</p>
                  </div>
                )}
                {!result && feedback && (
                  <div className="mh-feedback is-review">
                    <p className="practice-step-line">Step {feedback.stepIndex} of {feedback.stepCount} is the one to check.</p>
                    {feedback.stepText && <p className="practice-step-text">{feedback.stepText}</p>}
                    <p className="practice-step-hint"><strong>Try this:</strong> {feedback.hint}</p>
                  </div>
                )}
              </>
            ) : loading ? (
              <p role="status" className="practice-loading">Loading a question…</p>
            ) : (
              <div className="mh-practice-empty">
                <p>We could not load a question.</p>
                <button className="mh-outline-button" onClick={() => { void fetchQuestion(curriculumId, questionNumber || 1, mode.id); }}>Try again</button>
              </div>
            )}

            {question && (
              <DoubtBox
                user={user as User}
                topic={curriculumId}
                attemptId={attemptId}
                questionText={presentation?.prompt ?? question.text}
                onOpenChange={setDoubtOpen}
              />
            )}

            <div className="mh-practice-actions">
              {!answerLocked && (
                <button
                  className="mh-outline-button"
                  onClick={() => { void pauseLesson(); }}
                  disabled={loading || !attemptId}
                >
                  Pause lesson
                </button>
              )}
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
            {mode.id === 'mastery' && (
              <p>Your score: {sessionCorrect} of {sessionCorrect + sessionWrong}</p>
            )}
            <p>{nextStepAdvice(mode, sessionCorrect, sessionWrong)}</p>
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
      progress={progress}
      progressLoading={progressLoading}
      daily={daily}
      dailyLoading={dailyLoading}
      onEditProfile={() => setEditingProfile(true)}
      onSignOut={handleSignOut}
      practiceContent={practiceContent}
    />
  );
}
