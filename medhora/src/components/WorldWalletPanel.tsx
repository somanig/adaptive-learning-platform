import type { LedgerEntry, WalletPayload } from '../lib/worldApi';

const SOURCE_LABELS: Record<LedgerEntry['source'], string> = {
  practice: 'Practice',
  chill: 'Chill corner',
  stories: 'Stories',
  pets: 'Pet shop',
  study: 'Study circle',
};

function shortDate(value: string) {
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}Z` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

type Props = {
  wallet: WalletPayload | null;
  loading: boolean;
  error: string;
  onNavigate: (view: string) => void;
  onRefresh: () => void;
};

export default function WorldWalletPanel({ wallet, loading, error, onNavigate, onRefresh }: Props) {
  return (
    <div className="mh-popover mh-wallet-popover" role="dialog" aria-label="Points wallet">
      <strong>Points wallet</strong>
      {loading && <p role="status">Loading your points…</p>}
      {error && <p className="mh-error" role="alert">{error}</p>}
      {!loading && !error && wallet && (
        <>
          <p className="w-popover-balance"><b>{wallet.balance}</b> points available</p>
          <p className="w-popover-meta">
            Earned {wallet.lifetimeEarned} · Spent {wallet.lifetimeSpent}
          </p>
          {wallet.history.length > 0 ? (
            <ul className="w-popover-history">
              {wallet.history.slice(0, 6).map((entry) => (
                <li key={entry.id}>
                  <span aria-hidden="true">{entry.direction === 'earn' ? '＋' : '－'}</span>
                  <div>
                    <strong>{entry.description}</strong>
                    <small>{SOURCE_LABELS[entry.source]} · {shortDate(entry.createdAt)}</small>
                  </div>
                  <b className={entry.direction === 'earn' ? 'is-earn' : 'is-spend'}>
                    {entry.direction === 'earn' ? '+' : '−'}{entry.amount}
                  </b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="w-popover-empty">No points yet. Answer a practice question to earn your first points.</p>
          )}
          <button onClick={() => { onRefresh(); }}>Refresh balance</button>
          <button onClick={() => onNavigate('Practice')}>Earn points in Practice</button>
        </>
      )}
    </div>
  );
}
