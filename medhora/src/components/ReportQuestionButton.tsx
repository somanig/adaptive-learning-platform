import { useId, useState } from 'react';
import type { User } from 'firebase/auth';
import { medhoraRequest } from '../lib/api';
import { questionReportReasons, type QuestionReportReason } from '../lib/reportReasons';
import '../styles/report-question.css';

type SendState = 'idle' | 'sending' | 'sent' | 'duplicate' | 'error';

interface ReportQuestionButtonProps {
  user: User;
  itemId: string;
}

// One fixed-reason report per child, item and day. The panel has no text box,
// so a child can only pick a reason.
export default function ReportQuestionButton({ user, itemId }: ReportQuestionButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<QuestionReportReason | null>(null);
  const [state, setState] = useState<SendState>('idle');
  const panelId = useId();
  const titleId = useId();

  function close() {
    setOpen(false);
    setReason(null);
    setState('idle');
  }

  async function send() {
    if (!reason || state === 'sending') return;
    setState('sending');
    try {
      const result = await medhoraRequest<{ duplicate: boolean }>(user, '/api/report', {
        method: 'POST',
        body: JSON.stringify({ itemId, reason }),
      });
      setState(result.duplicate ? 'duplicate' : 'sent');
    } catch {
      setState('error');
    }
  }

  if (!open) {
    return (
      <div className="report-question">
        <button
          type="button"
          className="report-question-trigger"
          aria-expanded={false}
          aria-controls={panelId}
          onClick={() => setOpen(true)}
        >
          Report this question
        </button>
      </div>
    );
  }

  const finished = state === 'sent' || state === 'duplicate';

  return (
    <div className="report-question">
      <section
        id={panelId}
        className="report-question-panel"
        aria-labelledby={titleId}
        role="group"
      >
        <h3 id={titleId} className="report-question-title">What is wrong with this question?</h3>
        {finished ? (
          <p className="report-question-status" role="status">
            {state === 'duplicate'
              ? 'You already reported this question today. Thank you.'
              : 'Thank you. Your teacher can look at this question.'}
          </p>
        ) : (
          <>
            <fieldset className="report-question-reasons">
              <legend>Choose one reason</legend>
              {questionReportReasons.map((option) => (
                <label key={option.id} className="report-question-option">
                  <input
                    type="radio"
                    name={`report-reason-${panelId}`}
                    value={option.id}
                    checked={reason === option.id}
                    onChange={() => setReason(option.id)}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </fieldset>
            {state === 'error' && (
              <p className="report-question-error" role="alert">
                The report could not be sent. Please try again.
              </p>
            )}
            <div className="report-question-actions">
              <button
                type="button"
                className="mh-button-primary"
                onClick={() => { void send(); }}
                disabled={!reason || state === 'sending'}
              >
                {state === 'sending' ? 'Sending…' : 'Send report'}
              </button>
              <button
                type="button"
                className="mh-outline-button"
                onClick={close}
                disabled={state === 'sending'}
              >
                Cancel
              </button>
            </div>
          </>
        )}
        {finished && (
          <div className="report-question-actions">
            <button type="button" className="mh-outline-button" onClick={close}>
              Close
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
