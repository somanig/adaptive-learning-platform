import React, { useState } from 'react';
import { ClipboardCopy, MessageSquare, X } from 'lucide-react';

type FeedbackCategory = 'Bug' | 'Usability' | 'Learning quality' | 'Content' | 'Suggestion';

interface FeedbackDialogProps {
  onClose: () => void;
}

export const FeedbackDialog: React.FC<FeedbackDialogProps> = ({ onClose }) => {
  const [category, setCategory] = useState<FeedbackCategory>('Bug');
  const [screen, setScreen] = useState('');
  const [summary, setSummary] = useState('');
  const [steps, setSteps] = useState('');
  const [expected, setExpected] = useState('');
  const [actual, setActual] = useState('');
  const [report, setReport] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const buildId = import.meta.env.VITE_BUILD_ID?.trim() || 'not supplied by this build';

  const prepareReport = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextReport = [
      'ADAPTIVE LEARNING PLATFORM — PRIVATE TEST FEEDBACK',
      `Category: ${category}`,
      `Screen / workspace: ${screen.trim() || 'Not specified'}`,
      `Summary: ${summary.trim()}`,
      `Steps to reproduce: ${steps.trim() || 'Not provided'}`,
      `Expected result: ${expected.trim() || 'Not provided'}`,
      `Actual result: ${actual.trim() || 'Not provided'}`,
      `Build ID: ${buildId}`,
      `Page: ${window.location.pathname}`,
      `Reported at: ${new Date().toISOString()}`,
      '',
      'Privacy: report prepared by the tester; no information is sent automatically.',
    ].join('\n');
    setReport(nextReport);
    setCopyStatus('');
  };

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(report);
      setCopyStatus('Copied. Paste this report into your message to the product team.');
    } catch {
      setCopyStatus('Automatic copy is unavailable. Select the report below and copy it manually.');
    }
  };

  const update = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setReport('');
    setCopyStatus('');
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#182230]/45 p-3 sm:p-6" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-dialog-title"
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#E5DED2] bg-[#FFFCF6] p-5 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#F0EBFF] px-3 py-1 text-xs font-bold text-[#51409A]">
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              Private test feedback
            </div>
            <h2 id="feedback-dialog-title" className="mt-3 text-xl font-bold text-[#182230]">Help us improve the learning experience</h2>
            <p className="mt-1 text-sm leading-relaxed text-[#526174]">Describe what happened. A clear example helps us reproduce and fix it.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close feedback" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E5DED2] bg-white text-[#526174] hover:bg-[#F5F0E6]">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl border border-[#F0D9A8] bg-[#FFF7E5] p-3 text-xs leading-relaxed text-[#72531B]">
          Please do not include real children's names, school details, contact information, passwords, health information or other personal data. Use only the synthetic test learner.
        </div>

        <form onSubmit={prepareReport} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-[#263548]">
              Feedback type
              <select value={category} onChange={(event) => { setCategory(event.target.value as FeedbackCategory); setReport(''); }} className="mt-1.5 min-h-11 w-full rounded-xl border border-[#D9D3C8] bg-white px-3 text-sm font-normal">
                <option>Bug</option>
                <option>Usability</option>
                <option>Learning quality</option>
                <option>Content</option>
                <option>Suggestion</option>
              </select>
            </label>
            <label className="block text-sm font-semibold text-[#263548]">
              Screen / workspace
              <input value={screen} onChange={(event) => update(setScreen)(event.target.value)} placeholder="e.g. Student learning" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#D9D3C8] bg-white px-3 text-sm font-normal" />
            </label>
          </div>

          <label className="block text-sm font-semibold text-[#263548]">
            What happened? <span className="text-[#B5473B]">*</span>
            <input required value={summary} onChange={(event) => update(setSummary)(event.target.value)} maxLength={240} placeholder="One sentence describing the issue or feedback" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#D9D3C8] bg-white px-3 text-sm font-normal" />
          </label>

          <label className="block text-sm font-semibold text-[#263548]">
            Steps to reproduce
            <textarea value={steps} onChange={(event) => update(setSteps)(event.target.value)} rows={3} maxLength={1200} placeholder="What did you click or do immediately before it happened?" className="mt-1.5 w-full rounded-xl border border-[#D9D3C8] bg-white px-3 py-2 text-sm font-normal" />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-[#263548]">
              What did you expect?
              <textarea value={expected} onChange={(event) => update(setExpected)(event.target.value)} rows={2} maxLength={600} className="mt-1.5 w-full rounded-xl border border-[#D9D3C8] bg-white px-3 py-2 text-sm font-normal" />
            </label>
            <label className="block text-sm font-semibold text-[#263548]">
              What actually happened?
              <textarea value={actual} onChange={(event) => update(setActual)(event.target.value)} rows={2} maxLength={600} className="mt-1.5 w-full rounded-xl border border-[#D9D3C8] bg-white px-3 py-2 text-sm font-normal" />
            </label>
          </div>

          <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#6552B8] px-5 py-2 text-sm font-bold text-white hover:bg-[#51409A]">
            Prepare feedback report
          </button>
        </form>

        {report && (
          <div className="mt-5 border-t border-[#E5DED2] pt-5">
            <label htmlFor="prepared-feedback-report" className="block text-sm font-bold text-[#263548]">Prepared report</label>
            <textarea id="prepared-feedback-report" readOnly value={report} rows={9} className="mt-2 w-full rounded-xl border border-[#D9D3C8] bg-white p-3 font-mono text-xs leading-relaxed text-[#263548]" />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => void copyReport()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#CFC4EF] bg-[#F0EBFF] px-4 py-2 text-sm font-bold text-[#51409A]">
                <ClipboardCopy className="h-4 w-4" aria-hidden="true" />
                Copy report
              </button>
              <p role="status" aria-live="polite" className="text-xs text-[#37685D]">{copyStatus}</p>
            </div>
            <p className="mt-2 text-xs text-[#64748B]">Nothing is submitted or stored by the app. Paste the copied report into your message to the product team.</p>
          </div>
        )}
      </section>
    </div>
  );
};
