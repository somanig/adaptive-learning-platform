import { useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Alert, Button, Card, Loading } from '../ui';

const ACTIVITIES = [
  { kind: 'breathe', label: 'Breathe slowly', seconds: 60, note: 'In for four counts, out for six. Follow the circle.' },
  { kind: 'stretch', label: 'Stretch break', seconds: 45, note: 'Roll your shoulders, then reach up tall.' },
  { kind: 'quiet', label: 'Quiet minute', seconds: 60, note: 'Sit still and listen to the room around you.' },
];

/** Chill corner: a short, deliberate break between practice sessions. */
export function Chill(): JSX.Element {
  const [chosen, setChosen] = useState(ACTIVITIES[0]);
  const [left, setLeft] = useState(ACTIVITIES[0]?.seconds ?? 60);
  const [running, setRunning] = useState(false);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    void api<{ calmMinutes: number }>('/api/student/status')
      .then((result) => setMinutes(result.calmMinutes))
      .catch(() => setMinutes(null));
  }, []);

  const finish = async (seconds: number): Promise<void> => {
    setRunning(false);
    try {
      const result = await api<{ minutesThisWeek: number; coins: number }>('/api/calm', {
        method: 'POST',
        body: { kind: chosen.kind, seconds },
      });
      setMinutes(result.minutesThisWeek);
      setNotice(`Break saved. ${result.coins} coins in your purse.`);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  };

  useEffect(() => {
    if (!running) return;
    if (left <= 0) {
      void finish(chosen.seconds);
      return;
    }
    const timer = window.setTimeout(() => setLeft((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
    // finish is stable enough for this countdown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, left]);

  if (minutes === null && problem === null) return <Loading what="the chill corner" />;

  const start = (activity: (typeof ACTIVITIES)[number]): void => {
    setChosen(activity);
    setLeft(activity.seconds);
    setRunning(true);
    setNotice(null);
    setProblem(null);
  };

  return (
    <>
      <h1>Chill corner</h1>
      <Card
        title={running ? chosen.label : 'Take a short break'}
        subtitle={running ? chosen.note : 'A minute away from questions helps you come back sharper.'}
      >
        {running ? (
          <div className="calm" aria-live="polite">
            <div className={left % 2 === 0 ? 'calm-circle grow' : 'calm-circle'} aria-hidden="true" />
            <p className="calm-count">{left}s</p>
            <Button tone="quiet" onClick={() => setRunning(false)}>
              Stop
            </Button>
          </div>
        ) : (
          <div className="choices">
            {ACTIVITIES.map((activity) => (
              <Button key={activity.kind} tone="quiet" onClick={() => start(activity)}>
                {activity.label} · {activity.seconds}s
              </Button>
            ))}
          </div>
        )}
        {problem ? <Alert tone="bad">{problem}</Alert> : null}
        {notice ? <Alert tone="good">{notice}</Alert> : null}
        {minutes !== null ? <p className="muted">Calm minutes this week: {minutes}.</p> : null}
      </Card>
    </>
  );
}
