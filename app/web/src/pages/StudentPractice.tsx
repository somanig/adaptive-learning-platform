import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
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
}

interface Outcome {
  correct: boolean;
  answerShown: string | null;
  feedback: string;
  attemptsOnQuestion: number;
  mastery: { label: string; nextReviewAt: string | null; confirmed: boolean };
}

interface Reason {
  reason: string;
  label: string;
}

export function StudentPractice(): JSX.Element {
  const [status, setStatus] = useState<StudentStatus | null>(null);
  const [session, setSession] = useState<'practice' | 'check'>('practice');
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

  const loadNext = useCallback(async (next: 'practice' | 'check'): Promise<void> => {
    setBusy(true);
    setProblem(null);
    setOutcome(null);
    setNotice(null);
    setTutorReply(null);
    setAnswer('');
    try {
      const result = await api<{ item: Item }>(`/api/practice/next?session=${next}`);
      setItem(result.item);
      setAttemptId(crypto.randomUUID());
    } catch (error) {
      setItem(null);
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      const current = await loadStatus();
      if (current?.gate.allowed) await loadNext('practice');
      try {
        const list = await api<{ reasons: Reason[] }>('/api/reports/reasons');
        setReasons(list.reasons);
      } catch {
        setReasons([]);
      }
    })();
  }, [loadStatus, loadNext]);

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

  const submit = async (): Promise<void> => {
    if (!item) return;
    setBusy(true);
    setProblem(null);
    try {
      const result = await api<{ outcome: Outcome }>('/api/practice/answer', {
        method: 'POST',
        body: {
          attemptId,
          questionId: item.questionId,
          answer,
          sessionType: session,
          hintsUsed: tutorReply ? 1 : 0,
        },
      });
      setOutcome(result.outcome);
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

  return (
    <>
      <h1>Practise</h1>
      <Card subtitle={`${status.displayName} · ${status.level} · ${item?.objectiveTitle ?? 'Maths'}`}>
        <div className="row" role="group" aria-label="Choose a session">
          <Button
            tone={session === 'practice' ? 'primary' : 'quiet'}
            onClick={() => {
              setSession('practice');
              void loadNext('practice');
            }}
          >
            Practise
          </Button>
          <Button
            tone={session === 'check' ? 'primary' : 'quiet'}
            onClick={() => {
              setSession('check');
              void loadNext('check');
            }}
          >
            Check what I know
          </Button>
        </div>
        <p className="muted">
          {session === 'practice'
            ? 'Practice builds your confidence. A check is how a topic gets confirmed.'
            : 'A check uses questions a reviewer has signed off and released.'}
        </p>

        {problem ? <Alert tone="bad">{problem}</Alert> : null}
        {notice ? <Alert tone="good">{notice}</Alert> : null}

        {item ? (
          <>
            <p className="question">{item.stem}</p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <Field label="Your answer" value={answer} onChange={setAnswer} hint="Type a number, or a fraction like 3/4." />
              <Button type="submit" disabled={busy || answer.trim().length === 0}>
                {busy ? 'Checking…' : 'Check answer'}
              </Button>
            </form>
            {outcome ? (
              <>
                <Alert tone={outcome.correct ? 'good' : 'warn'}>
                  {outcome.feedback}
                  {outcome.answerShown ? <> The answer is <strong>{outcome.answerShown}</strong>.</> : null}
                </Alert>
                <p className="muted">Where you are with this: {outcome.mastery.label}.</p>
                <Button
                  onClick={() => {
                    void loadNext(session);
                  }}
                >
                  Next question
                </Button>
              </>
            ) : null}
          </>
        ) : (
          <Loading what="a question" />
        )}
      </Card>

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
