import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Alert, Button, Card, ConfirmButton, Field, Loading } from '../ui';

interface ProgressItem {
  objectiveId: string;
  title: string;
  label: string;
  revisitDue: boolean;
}

interface Child {
  studentId: string;
  displayName: string;
  level: string;
  consent: { practice: boolean; tutor: boolean };
  shareCode: string | null;
  progress: ProgressItem[];
}

export function Guardian(): JSX.Element {
  const [children, setChildren] = useState<Child[] | null>(null);
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    try {
      const result = await api<{ children: Child[] }>('/api/guardian/children');
      setChildren(result.children);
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

  const link = (): void => {
    void run(async () => {
      await api('/api/guardian/link', { method: 'POST', body: { code } });
      setCode('');
      return 'That account is now linked to you.';
    });
  };

  const consent = (studentId: string, scope: 'practice' | 'tutor', action: 'grant' | 'withdraw'): void => {
    void run(async () => {
      await api('/api/guardian/consent', { method: 'POST', body: { studentId, scope, action } });
      return action === 'grant'
        ? scope === 'tutor'
          ? 'The helper is now allowed for this child.'
          : 'Practice is now allowed for this child.'
        : scope === 'tutor'
          ? 'The helper is switched off for this child.'
          : 'Practice is paused straight away for this child.';
    });
  };

  const exportChild = (child: Child): void => {
    void run(async () => {
      const document = await api<Record<string, unknown>>('/api/guardian/export', {
        method: 'POST',
        body: { studentId: child.studentId },
      });
      const blob = new Blob([JSON.stringify(document, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = `medhora-export-${child.studentId}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      return `Export for ${child.displayName} downloaded. It holds only this child's data.`;
    });
  };

  const deleteChild = (child: Child): void => {
    void run(async () => {
      await api('/api/guardian/delete', {
        method: 'POST',
        body: { studentId: child.studentId, confirm: true },
      });
      return `${child.displayName}'s account and practice history have been deleted.`;
    });
  };

  if (!children) return <Loading what="your family area" />;

  return (
    <>
      <h1>Family area</h1>
      {problem ? <Alert tone="bad">{problem}</Alert> : null}
      {notice ? <Alert tone="good">{notice}</Alert> : null}

      <Card title="Link a child" subtitle="Type the code your child shows you. Each code works once.">
        <Field label="Link code" value={code} onChange={setCode} hint="For example: FROG-2468" />
        <Button onClick={link} disabled={code.trim().length < 6}>
          Link this child
        </Button>
      </Card>

      {children.length === 0 ? (
        <Card>
          <p>No children are linked to you yet. Ask your child for their code, then link them above.</p>
        </Card>
      ) : null}

      {children.map((child) => (
        <Card key={child.studentId} title={child.displayName} subtitle={`${child.level} maths`}>
          <h3>Permission</h3>
          <p>
            Practice: <strong>{child.consent.practice ? 'allowed' : 'not allowed yet'}</strong>
            {' · '}
            Helper: <strong>{child.consent.tutor ? 'allowed' : 'off'}</strong>
          </p>
          <div className="row">
            {child.consent.practice ? (
              <ConfirmButton
                label="Pause practice"
                confirmLabel="Yes, pause practice now"
                tone="danger"
                onConfirm={() => consent(child.studentId, 'practice', 'withdraw')}
              />
            ) : (
              <Button onClick={() => consent(child.studentId, 'practice', 'grant')}>
                Allow practice
              </Button>
            )}
            {child.consent.tutor ? (
              <Button tone="quiet" onClick={() => consent(child.studentId, 'tutor', 'withdraw')}>
                Switch off the helper
              </Button>
            ) : (
              <Button tone="quiet" onClick={() => consent(child.studentId, 'tutor', 'grant')}>
                Allow the helper
              </Button>
            )}
          </div>

          <h3>How it is going</h3>
          {child.progress.length === 0 ? (
            <p className="muted">Nothing to show yet. This fills in once your child starts practising.</p>
          ) : (
            <ul className="list">
              {child.progress.map((item) => (
                <li key={item.objectiveId}>
                  <strong>{item.title}</strong> — {item.label}
                  {item.revisitDue ? <span className="muted"> · ready for another look</span> : null}
                </li>
              ))}
            </ul>
          )}

          <h3>Your child's data</h3>
          <div className="row">
            <Button tone="quiet" onClick={() => exportChild(child)}>
              Download a copy
            </Button>
            <ConfirmButton
              label="Delete this account"
              confirmLabel="Yes, delete for good"
              tone="danger"
              onConfirm={() => deleteChild(child)}
            />
          </div>
          <p className="muted">
            A copy holds only this child's practice records. Deleting removes them and leaves one line in
            the audit log with no child data in it.
          </p>
        </Card>
      ))}
    </>
  );
}
