import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Alert, Button, Card, Field, Loading } from '../ui';

interface Story {
  id: string;
  title: string;
  subject: string;
  level: string;
  body: string;
  question: string;
  minutes: number;
  read: boolean;
}

/** Short reading stories with one question at the end. */
export function Stories(): JSX.Element {
  const [stories, setStories] = useState<Story[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<{ correct: boolean; answerShown: string | null } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    try {
      const data = await api<{ stories: Story[] }>('/api/stories');
      setStories(data.stories);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const send = async (storyId: string): Promise<void> => {
    setProblem(null);
    try {
      const data = await api<{ correct: boolean; answerShown: string | null; coins: number }>(
        '/api/stories/read',
        { method: 'POST', body: { storyId, answer } },
      );
      setResult(data);
      await load();
    } catch (error) {
      setProblem(errorMessage(error));
    }
  };

  if (!stories) return <Loading what="the stories" />;

  return (
    <>
      <h1>Stories</h1>
      <Card subtitle="A short read for your level. Answer the question at the end to earn coins.">
        <p className="muted">Every story has one question. A correct answer earns three coins.</p>
      </Card>

      {problem ? <Alert tone="bad">{problem}</Alert> : null}

      {stories.length === 0 ? (
        <Card>
          <p className="muted">No stories for your level yet.</p>
        </Card>
      ) : null}

      {stories.map((story) => (
        <Card key={story.id} title={story.title} subtitle={`${story.minutes} min · ${story.read ? 'read' : 'new'}`}>
          <p>{story.body}</p>
          <p>
            <strong>{story.question}</strong>
          </p>
          {openId === story.id ? (
            <>
              <Field label="Your answer" value={answer} onChange={setAnswer} />
              <Button onClick={() => void send(story.id)}>Check my answer</Button>
              {result ? (
                <Alert tone={result.correct ? 'good' : 'warn'}>
                  {result.correct
                    ? 'That is right. Three coins for you.'
                    : `Not quite. The answer is ${result.answerShown}.`}
                </Alert>
              ) : null}
            </>
          ) : (
            <Button
              tone="quiet"
              onClick={() => {
                setOpenId(story.id);
                setAnswer('');
                setResult(null);
              }}
            >
              Answer the question
            </Button>
          )}
        </Card>
      ))}
    </>
  );
}
