import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { useFeatures } from '../features';
import { Alert, Button, Card, Loading } from '../ui';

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

/** Video lessons and worked examples for the chosen subject. */
export function Lessons(): JSX.Element {
  const { subject } = useFeatures();
  const [level, setLevel] = useState<string | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [examples, setExamples] = useState<WorkedExample[]>([]);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    try {
      const profile = await api<{ profile: { level: string | null } }>('/api/me/profile');
      const studentLevel = profile.profile.level ?? 'P6';
      setLevel(studentLevel);
      const [lessonData, exampleData] = await Promise.all([
        api<{ lessons: Lesson[] }>(`/api/lessons?subject=${subject}&level=${studentLevel}`),
        api<{ examples: WorkedExample[] }>(`/api/lessons/worked?subject=${subject}&level=${studentLevel}`),
      ]);
      setLessons(lessonData.lessons);
      setExamples(exampleData.examples);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }, [subject]);

  useEffect(() => {
    void load();
  }, [load]);

  if (level === null && !problem) return <Loading what="the lessons" />;

  return (
    <>
      <h1>Video lessons</h1>
      <Card subtitle={`For ${level ?? 'your level'}. Watch a short video, then go back and practise the same idea.`}>
        <p className="muted">Choose a subject in the bar above to change the videos.</p>
      </Card>

      {problem ? <Alert tone="bad">{problem}</Alert> : null}

      <Card title="Watch">
        {lessons.length === 0 ? (
          <p className="muted">No videos for this subject yet.</p>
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

      <Card title="Worked examples" subtitle="The steps, in order, with nothing skipped.">
        {examples.length === 0 ? (
          <p className="muted">No worked examples for this subject yet.</p>
        ) : (
          examples.map((example) => (
            <div key={example.id} className="worked">
              <h3>{example.title}</h3>
              <p className="question">{example.prompt}</p>
              <ol>
                {example.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          ))
        )}
        <Button tone="quiet" onClick={() => void load()}>
          Refresh
        </Button>
      </Card>
    </>
  );
}
