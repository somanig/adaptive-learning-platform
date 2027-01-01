import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, errorMessage } from '../api';
import { useFeatures } from '../features';
import { Alert, Button, Card, Field, Loading } from '../ui';

interface Gate {
  allowed: boolean;
  reason: string | null;
  title: string;
  message: string;
  nextStep: string;
}

interface StudentStatus {
  displayName: string;
  level: string;
  gate: Gate;
  shareCode: string | null;
  consent: { practice: boolean; tutor: boolean };
  coins: number;
  calmMinutes: number;
  flags: { practice: boolean; tutor: boolean };
}

interface Item {
  questionId: string;
  stem: string;
  level: string;
  strand: string;
  objectiveTitle: string;
  mode: 'generated' | 'bank';
  sessionType: 'practice' | 'check';
  method: string;
  answer: string | null;
}

interface Outcome {
  correct: boolean;
  answerShown: string | null;
  feedback: string;
  attemptsOnQuestion: number;
  coins: number;
  mastery: { label: string; nextReviewAt: string | null; confirmed: boolean };
}

interface Reason {
  reason: string;
  label: string;
}

interface Lesson {
  id: string;
  title: string;
  provider: string;
  url: string;
  minutes: number;
  blurb: string;
}

interface WorkedExample {
  id: string;
  title: string;
  prompt: string;
  steps: string[];
}

const SPRINT_SECONDS = 60;

export function StudentPractice(): JSX.Element {
  const { subject, features } = useFeatures();
  const [status, setStatus] = useState<StudentStatus | null>(null);
  const [method, setMethod] = useState('practice');
  const [item, setItem] = useState<Item | null>(null);
  const [answer, setAnswer] = useState('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [attemptId, setAttemptId] = useState<string>('');
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Reason[]>([]);
  const [tutorText, setTutorText] = useState('');
  const [tutorReply, setTutorReply] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [examples, setExamples] = useState<WorkedExample[]>([]);
  const [remaining, setRemaining] = useState(SPRINT_SECONDS);
  const [sprintScore, setSprintScore] = useState(0);

  const loadStatus = useCallback(async (): Promise<StudentStatus | null> => {
    try {
      const result = await api<StudentStatus>('/api/student/status');
      setStatus(result);
      return result;
    } catch (error) {
      setProblem(errorMessage(error));
      return null;
    }
  }, []);

  const loadNext = useCallback(
    async (next: string, nextSubject: string): Promise<void> => {
      setBusy(true);
      setProblem(null);
      setOutcome(null);
      setNotice(null);
      setTutorReply(null);
      setRevealed(false);
      setAnswer('');
      try {
        const query = new URLSearchParams({ method: next });
        if (nextSubject) query.set('subject', nextSubject);
        const result = await api<{ item: Item }>(`/api/practice/next?${query.toString()}`);
        setItem(result.item);
        setAttemptId(crypto.randomUUID());
      } catch (error) {
        setItem(null);
        setProblem(errorMessage(error));
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  useEffect(() => {
    void (async () => {
      const current = await loadStatus();
      if (current?.gate.allowed) await loadNext(method, subject);
      try {
        const list = await api<{ reasons: Reason[] }>('/api/reports/reasons');
        setReasons(list.reasons);
      } catch {
        setReasons([]);
      }
    })();
    // Only the first load; method and subject changes reload through their handlers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switching subject reloads the question for that subject.
  const firstSubject = useRef(true);
  useEffect(() => {
    if (firstSubject.current) {
      firstSubject.current = false;
      return;
    }
    if (status?.gate.allowed) void loadNext(method, subject);
    // Only a subject change should trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject]);

  // Video lessons and worked examples load when that method is chosen.
  useEffect(() => {
    if (!status) return;
    if (method === 'video' && lessons.length === 0) {
      void api<{ lessons: Lesson[] }>(`/api/lessons?subject=${subject}&level=${status.level}`)
        .then((result) => setLessons(result.lessons))
        .catch(() => setLessons([]));
    }
    if (method === 'worked' && examples.length === 0) {
      void api<{ examples: WorkedExample[] }>(`/api/lessons/worked?subject=${subject}&level=${status.level}`)
        .then((result) => setExamples(result.examples))
        .catch(() => setExamples([]));
    }
  }, [method, subject, status, lessons.length, examples.length]);

  // The timed sprint counts down while the method is on screen.
  useEffect(() => {
    if (method !== 'timed') {
      setRemaining(SPRINT_SECONDS);
      setSprintScore(0);
      return;
    }
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setRemaining((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [method, remaining]);

  const methods = useMemo(
    () => features?.methods ?? [{ method: 'practice', label: 'Practise' }],
    [features],
  );

  if (!status) return <Loading what="your practice" />;

  if (!status.gate.allowed) {
    return (
      <Card title={status.gate.title}>
        <p>{status.gate.message}</p>
        <p>
          <strong>{status.gate.nextStep}</strong>
        </p>
        {status.shareCode ? <p className="big-code">{status.shareCode}</p> : null}
        <p className="muted">
          There are no questions on this screen until a grown-up has linked your account and said yes.
        </p>
        <Button tone="quiet" onClick={() => void loadStatus()}>
          Check again
        </Button>
      </Card>
    );
  }

  const chooseMethod = (next: string): void => {
    setMethod(next);
    if (next === 'timed') {
      setRemaining(SPRINT_SECONDS);
      setSprintScore(0);
    }
    void loadNext(next, subject);
  };

  const submit = async (given: string): Promise<void> => {
    if (!item) return;
    setBusy(true);
    setProblem(null);
    try {
      const result = await api<{ outcome: Outcome }>('/api/practice/answer', {
        method: 'POST',
        body: {
          attemptId,
          questionId: item.questionId,
          answer: given,
          sessionType: item.sessionType,
          hintsUsed: tutorReply ? 1 : 0,
          method,
        },
      });
      setOutcome(result.outcome);
      if (method === 'timed' && result.outcome.correct) setSprintScore((value) => value + 1);
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const sendReport = async (reason: string): Promise<void> => {
    if (!item) return;
    try {
      const result = await api<{ message: string }>('/api/reports', {
        method: 'POST',
        body: { questionId: item.questionId, reason },
      });
      setNotice(result.message);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  };

  const askTutor = async (): Promise<void> => {
    if (!item) return;
    try {
      const result = await api<{ reply: string }>('/api/tutor/ask', {
        method: 'POST',
        body: { questionId: item.questionId, message: tutorText },
      });
      setTutorReply(result.reply);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  };

  const sprintOver = method === 'timed' && remaining <= 0;
  const methodLabel = methods.find((entry) => entry.method === method)?.label ?? 'Practise';

  return (
    <>
      <h1>Practise</h1>
      <Card subtitle={`${status.displayName} · ${status.level} · ${status.coins} coins`}>
        <p className="muted">
          Choose a subject in the bar above, then choose how you want to practise today. Only a check can
          confirm a topic.
        </p>
        <div className="choices" role="group" aria-label="Choose a practice method">
          {methods.map((entry) => (
            <Button
              key={entry.method}
              tone={method === entry.method ? 'primary' : 'quiet'}
              onClick={() => chooseMethod(entry.method)}
            >
              {entry.label}
            </Button>
          ))}
        </div>
        {method === 'timed' ? (
          <p className="sprint-chip" role="status">
            {sprintOver ? 'Time is up' : `${remaining}s left`} · {sprintScore} right so far
          </p>
        ) : null}
      </Card>

      {problem ? <Alert tone="bad">{problem}</Alert> : null}
      {notice ? <Alert tone="good">{notice}</Alert> : null}

      {method === 'video' ? (
        <Card title="Video lesson" subtitle="Watch first, then try a question on the same idea.">
          {lessons.length === 0 ? (
            <p className="muted">No video lessons for this subject yet.</p>
          ) : (
            <ul className="list">
              {lessons.map((lesson) => (
                <li key={lesson.id}>
                  <div className="row">
                    <strong>{lesson.title}</strong>
                    <span className="pill">{lesson.provider}</span>
                    <span className="muted">{lesson.minutes} min</span>
                  </div>
                  <p className="muted">{lesson.blurb}</p>
                  <a className="button button-quiet" href={lesson.url} target="_blank" rel="noopener noreferrer">
                    Open the video
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      {method === 'worked' && examples.length > 0 ? (
        <Card title="Worked example" subtitle="Read the steps, then try one like it.">
          {examples.map((example) => (
            <div key={example.id} className="worked">
              <h3>{example.title}</h3>
              <p className="question">{example.prompt}</p>
              <ol>
                {example.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          ))}
        </Card>
      ) : null}

      {item && !sprintOver ? (
        <Card subtitle={`${methodLabel} · ${item.objectiveTitle} · ${item.strand}`}>
          <p className="question">{item.stem}</p>

          {method === 'flashcards' ? (
            <>
              {revealed ? (
                <>
                  <Alert tone="info">
                    The answer is <strong>{item.answer}</strong>.
                  </Alert>
                  <div className="row">
                    <Button onClick={() => void submit(item.answer ?? '')}>I knew it</Button>
                    <Button tone="quiet" onClick={() => void submit('not yet')}>
                      Not yet
                    </Button>
                  </div>
                </>
              ) : (
                <Button onClick={() => setRevealed(true)}>Show the answer</Button>
              )}
            </>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void submit(answer);
              }}
            >
              <Field
                label="Your answer"
                value={answer}
                onChange={setAnswer}
                hint="Type a number, a word, or a fraction like 3/4."
              />
              <Button type="submit" disabled={busy || answer.trim().length === 0}>
                {busy ? 'Checking…' : 'Check answer'}
              </Button>
            </form>
          )}

          {outcome ? (
            <>
              <Alert tone={outcome.correct ? 'good' : 'warn'}>
                {outcome.feedback}
                {outcome.answerShown ? (
                  <>
                    {' '}
                    The answer is <strong>{outcome.answerShown}</strong>.
                  </>
                ) : null}
              </Alert>
              <p className="muted">
                Where you are with this: {outcome.mastery.label}. Coins: {outcome.coins}.
              </p>
              <Button onClick={() => void loadNext(method, subject)}>Next question</Button>
            </>
          ) : null}
        </Card>
      ) : null}

      {sprintOver ? (
        <Card title="Sprint finished" subtitle={`You answered ${sprintScore} correctly in ${SPRINT_SECONDS} seconds.`}>
          <Button onClick={() => chooseMethod('timed')}>Go again</Button>
        </Card>
      ) : null}

      {item ? (
        <Card title="Something wrong with this question?" subtitle="Pick a reason. No typing needed.">
          <div className="choices">
            {reasons.map((reason) => (
              <Button key={reason.reason} tone="quiet" onClick={() => void sendReport(reason.reason)}>
                {reason.label}
              </Button>
            ))}
          </div>
        </Card>
      ) : null}

      {item && status.flags.tutor && status.consent.tutor ? (
        <Card title="Ask for a hint" subtitle="The helper gives a hint first. It will not hand you the answer before you have tried.">
          <Field label="What would you like help with?" value={tutorText} onChange={setTutorText} />
          <Button tone="quiet" onClick={() => void askTutor()}>
            Ask for a hint
          </Button>
          {tutorReply ? <Alert tone="info">{tutorReply}</Alert> : null}
        </Card>
      ) : null}
    </>
  );
}
