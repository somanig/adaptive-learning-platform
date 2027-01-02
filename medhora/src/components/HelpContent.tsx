import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchHelp, type HelpPage, type Workspace } from '../lib/helpApi';
import '../styles/help.css';

type Props = {
  workspace: Workspace;
  /** The section a reader asked for, focused once the text is on screen. */
  section?: 'faq' | 'support';
};

const SUPPORT_STEPS: Record<Workspace, readonly string[]> = {
  student: [
    'Ask a grown-up you trust at home or at school to sit with you.',
    'Tell them what you were doing and what you saw on the screen.',
    'Never type a password, a phone number or your address here.',
  ],
  parent: [
    'Open the guardian area and check your child is linked with consent on.',
    'If something still looks wrong, write down the screen you were on.',
    'Your child’s school contact can pass the message to the MEDHORA team.',
  ],
  reviewer: [
    'Check the review panel says which check is still missing.',
    'A topic releases only after its required checks have passed.',
    'Your administrator can raise anything the panel does not explain.',
  ],
  admin: [
    'Use the audit page to see who changed what, and when.',
    'Accounts and roles change in the accounts page.',
    'Your support mailbox is set by the team that runs MEDHORA.',
  ],
};

export default function HelpContent({ workspace, section }: Props) {
  const [page, setPage] = useState<HelpPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const faqHeading = useRef<HTMLHeadingElement | null>(null);
  const supportHeading = useRef<HTMLHeadingElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setPage(await fetchHelp(workspace));
    } catch (cause) {
      setPage(null);
      setError(cause instanceof Error ? cause.message : 'The help page could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [workspace]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!page || !section) return;
    const target = section === 'faq' ? faqHeading.current : supportHeading.current;
    target?.focus();
    // jsdom has no scrollIntoView, so the focus move is what a test can see.
    if (typeof target?.scrollIntoView === 'function') target.scrollIntoView({ block: 'start' });
  }, [page, section]);

  return (
    <div className="help-content">
      <p className="help-lead">
        Learning here is free, and you never have to pay to ask a question. Nothing on this
        page is a test, and nobody is ranked by what they ask.
      </p>

      {loading && <p className="help-status" role="status">Loading the help page…</p>}

      {error && (
        <div className="help-error" role="alert">
          <p>{error}</p>
          <button type="button" className="button-secondary" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {page && (
        <>
          <section className="help-card" aria-labelledby="help-ask">
            <h2 id="help-ask">Ask for help</h2>
            <p>
              If a question is hard, say so. A grown-up can read it with you, and the team can
              look at the question. Asking never costs points and never lowers a score.
            </p>
            <ul className="help-steps">
              {SUPPORT_STEPS[workspace].map((step) => <li key={step}>{step}</li>)}
            </ul>
          </section>

          <section className="help-card" aria-labelledby="help-faq">
            <h2 id="help-faq" ref={faqHeading} tabIndex={-1}>
              {page.links.find((link) => link.id === 'faq')?.label ?? 'Questions people often ask'}
            </h2>
            <ul className="help-faq">
              {page.faq.map((entry) => (
                <li key={entry.id}>
                  <details>
                    <summary>{entry.question}</summary>
                    <p>{entry.answer}</p>
                  </details>
                </li>
              ))}
            </ul>
          </section>

          <section className="help-card" aria-labelledby="help-support">
            <h2 id="help-support" ref={supportHeading} tabIndex={-1}>
              {page.links.find((link) => link.id === 'support')?.label ?? 'Send a message to support'}
            </h2>
            {page.support.channel === 'email' ? (
              <>
                <p>Write to the team and say what you were doing and what you saw.</p>
                <a className="help-mail" href={page.support.href}>{page.support.label}</a>
              </>
            ) : (
              <p className="help-support-note">
                Support starts with a grown-up who can reach the MEDHORA team. The steps above
                show who to ask. A message sent this way reaches a person, and nothing is
                published anywhere.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
