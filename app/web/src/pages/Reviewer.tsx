import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Alert, Button, Card, Loading } from '../ui';

interface QueueItem {
  questionId: string;
  stem: string;
  answer: string;
  level: string;
  objectiveTitle: string;
  signedOff: boolean;
}

interface ObjectiveRow {
  id: string;
  code: string;
  title: string;
  level: string;
  status: string;
  total: number;
  signedOff: number;
  released: boolean;
}

interface ReportItem {
  reportId: string;
  questionId: string;
  reason: string;
  at: string;
  stem: string;
  level: string;
}

interface Sample {
  questionId: string;
  stem: string;
  answer: string;
  templateName: string | null;
  templateVersion: string | null;
  params: string;
  servedCount: number;
}

export function Reviewer(): JSX.Element {
  const [queue, setQueue] = useState<QueueItem[] | null>(null);
  const [objectives, setObjectives] = useState<ObjectiveRow[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    try {
      const [queueResult, objectiveResult, reportResult, sampleResult] = await Promise.all([
        api<{ items: QueueItem[] }>('/api/review/queue?limit=10'),
        api<{ objectives: ObjectiveRow[] }>('/api/review/objectives'),
        api<{ items: ReportItem[] }>('/api/review/reports?limit=20'),
        api<{ items: Sample[] }>('/api/review/samples?limit=6'),
      ]);
      setQueue(queueResult.items);
      setObjectives(objectiveResult.objectives);
      setReports(reportResult.items);
      setSamples(sampleResult.items);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (action: () => Promise<string>): Promise<void> => {
    setProblem(null);
    setNotice(null);
    try {
      setNotice(await action());
      await load();
    } catch (error) {
      setProblem(errorMessage(error));
    }
  };

  const decide = (questionId: string, decision: 'approved' | 'rejected'): void => {
    void run(async () => {
      await api('/api/review/decision', { method: 'POST', body: { questionId, decision } });
      return decision === 'approved' ? 'Signed off. One question at a time.' : 'Marked as rejected.';
    });
  };

  const release = (objectiveId: string): void => {
    void run(async () => {
      const result = await api<{ releasedQuestions: number }>('/api/review/release', {
        method: 'POST',
        body: { objectiveId },
      });
      return `Released ${result.releasedQuestions} question(s). Children can now see this check.`;
    });
  };

  if (!queue) return <Loading what="the review queue" />;

  return (
    <>
      <h1>Content review</h1>
      {problem ? <Alert tone="bad">{problem}</Alert> : null}
      {notice ? <Alert tone="good">{notice}</Alert> : null}

      <Card title="Release" subtitle="An objective is released only when every question in it has one sign-off.">
        <table>
          <thead>
            <tr>
              <th scope="col">Objective</th>
              <th scope="col">Level</th>
              <th scope="col">Signed off</th>
              <th scope="col">Status</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {objectives.map((objective) => (
              <tr key={objective.id}>
                <td>
                  {objective.title}
                  <span className="muted"> ({objective.code})</span>
                </td>
                <td>{objective.level}</td>
                <td>
                  {objective.signedOff} / {objective.total}
                </td>
                <td>{objective.status}</td>
                <td>
                  {objective.released ? (
                    <span className="muted">Released</span>
                  ) : (
                    <Button
                      tone="quiet"
                      disabled={objective.total === 0 || objective.signedOff < objective.total}
                      onClick={() => release(objective.id)}
                    >
                      Release
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card title="Queue" subtitle="One question at a time. There is no batch sign-off.">
        {queue.length === 0 ? (
          <p>Nothing waiting for a sign-off.</p>
        ) : (
          <ul className="list">
            {queue.map((item) => (
              <li key={item.questionId}>
                <p>{item.stem}</p>
                <p className="muted">
                  Answer: {item.answer} · {item.level} · {item.objectiveTitle}
                </p>
                <div className="row">
                  <Button onClick={() => decide(item.questionId, 'approved')}>Sign off</Button>
                  <Button tone="quiet" onClick={() => decide(item.questionId, 'rejected')}>
                    Reject
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Reported questions" subtitle="Reports carry the question and the reason only — no child data.">
        {reports.length === 0 ? (
          <p>No reports yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Question</th>
                <th scope="col">Reason</th>
                <th scope="col">When</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => (
                <tr key={report.reportId}>
                  <td>
                    {report.stem}
                    <span className="muted"> ({report.level})</span>
                  </td>
                  <td>{report.reason}</td>
                  <td>{new Date(report.at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card title="Sampled generated questions" subtitle="Every served question is logged with its template and parameters.">
        {samples.length === 0 ? (
          <p>No generated questions have been served yet.</p>
        ) : (
          <ul className="list">
            {samples.map((sample) => (
              <li key={sample.questionId}>
                <p>{sample.stem}</p>
                <p className="muted">
                  Answer {sample.answer} · template {sample.templateName} v{sample.templateVersion} ·
                  parameters {sample.params} · served {sample.servedCount}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
