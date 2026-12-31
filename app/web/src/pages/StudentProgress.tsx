import { useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Link } from '../router';
import { Alert, Card, Loading } from '../ui';

interface ProgressItem {
  objectiveId: string;
  title: string;
  level: string;
  label: string;
  evidenceCount: number;
  nextReviewAt: string | null;
  revisitDue: boolean;
}

interface ProgressResponse {
  items: ProgressItem[];
  comeBackTo: { objectiveId: string; title: string; prompt: string }[];
}

function whenText(iso: string | null): string {
  if (!iso) return 'after a few more questions';
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function StudentProgress(): JSX.Element {
  const [data, setData] = useState<ProgressResponse | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        setData(await api<ProgressResponse>('/api/progress'));
      } catch (error) {
        setProblem(errorMessage(error));
      }
    })();
  }, []);

  if (problem) return <Alert tone="bad">{problem}</Alert>;
  if (!data) return <Loading what="your progress" />;

  return (
    <>
      <h1>My progress</h1>
      {data.comeBackTo.length > 0 ? (
        <Card title="Come back to this" subtitle="These are ready for another look. A short visit is enough.">
          <ul className="list">
            {data.comeBackTo.map((prompt) => (
              <li key={prompt.objectiveId}>
                <strong>{prompt.title}</strong>
                <p className="muted">{prompt.prompt}</p>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card title="What I have worked on" subtitle="Your own progress only. There are no rankings here.">
        {data.items.length === 0 ? (
          <p>Nothing yet. Your first few questions will start this list.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Topic</th>
                <th scope="col">Where I am</th>
                <th scope="col">Questions</th>
                <th scope="col">Next look</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.objectiveId}>
                  <td>
                    {item.title}
                    <span className="muted"> ({item.level})</span>
                  </td>
                  <td>{item.label}</td>
                  <td>{item.evidenceCount}</td>
                  <td>{item.revisitDue ? 'Ready now' : whenText(item.nextReviewAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="row">
          <Link to="/student" className="button">
            Back to practising
          </Link>
        </p>
      </Card>
    </>
  );
}
