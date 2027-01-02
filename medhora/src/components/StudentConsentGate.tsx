import LegalLinks from './LegalLinks';

type Props = {
  linkCode: string | null;
  checking: boolean;
  /** A plain message when the consent check could not be read. */
  problem?: string | null;
  onRefresh: () => void;
  onSignOut: () => void;
};

export function StudentConsentGate({ linkCode, checking, problem, onRefresh, onSignOut }: Props) {
  return (
    <main className="page-shell" aria-label="Guardian consent required">
      <div className="container narrow-card">
        <p className="eyebrow">A parent or guardian is needed</p>
        <h1>Ask a parent or guardian to link your account</h1>
        <p className="muted-copy">
          Practice stays paused until a parent or guardian links to your account and says yes to practice.
        </p>
        {problem ? (
          <p className="muted-copy" role="status" data-testid="consent-problem">{problem}</p>
        ) : null}
        {linkCode ? (
          <div className="consent-code-box" style={{ margin: '20px 0', padding: '16px', border: '1px solid #e5dcf3', borderRadius: '14px', background: '#faf8ff' }}>
            <p className="eyebrow" style={{ marginBottom: '6px' }}>Your link code</p>
            <p style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '0.18em', margin: 0 }} data-testid="student-link-code">
              {linkCode}
            </p>
            <p className="muted-copy" style={{ marginTop: '8px', marginBottom: 0 }}>
              Show this code to your parent or guardian. They enter it once in their MEDHORA account.
            </p>
          </div>
        ) : null}
        <LegalLinks lead="For a parent to read:" />
        <div className="row-actions" style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
          <button type="button" className="button-primary" onClick={onRefresh} disabled={checking}>
            {checking ? 'Checking...' : 'Check again'}
          </button>
          <button type="button" className="button-secondary" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </div>
    </main>
  );
}
