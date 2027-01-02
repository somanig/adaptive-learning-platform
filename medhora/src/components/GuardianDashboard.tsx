import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  deleteChildData,
  exportChildData,
  fetchChildLearningSummary,
  fetchLinkedChildren,
  linkChildByCode,
  setChildConsent,
  setLeaderboardOptIn,
  type ChildLearningSummary,
  type GuardianExportResult,
  type LinkedChild,
} from '../lib/guardianApi';
import ChildPickReasons from './ChildPickReasons';
import { ParentOnboardingGuide } from './ParentOnboardingGuide';
import TextSizeControl from './TextSizeControl';
import LegalLinks from './LegalLinks';
import { DISPLAY_NAME_MAX } from '../../shared/streakBoard';

type Props = {
  user: User;
  onSignOut: () => void;
};

function hasAnalyticsConsent(child: LinkedChild): boolean {
  return child.scopes.includes('analytics') || child.scopes.includes('all');
}

function formatActivityDate(value: string): string {
  const date = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function weekDays(summary: ChildLearningSummary) {
  const counts = new Map(summary.activityByDay.map((day) => [day.day, day.attempts] as const));
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - 6 + index);
    const key = date.toISOString().slice(0, 10);
    return {
      key,
      label: date.toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' }),
      attempts: counts.get(key) ?? 0,
    };
  });
}

function LearningSummary({ summary, learnerName, user, learnerId }: { summary: ChildLearningSummary; learnerName: string; user: User; learnerId: string }) {
  const [activeTab, setActiveTab] = useState<'progress' | 'strengths' | 'revisit' | 'weekly' | 'logins'>('progress');
  const days = weekDays(summary);
  const maxAttempts = Math.max(1, ...days.map((day) => day.attempts));
  const topicsToRevisit = summary.topicBreakdown.filter(
    (topic) => topic.incorrect >= 2 && topic.incorrect > topic.correct,
  );
  const strengths = summary.topicBreakdown.filter(
    (topic) => topic.attempts >= 3 && topic.accuracy !== null && topic.accuracy >= 80,
  );
  const tabs = [
    { id: 'progress', label: 'Progress' },
    { id: 'strengths', label: 'Strengths' },
    { id: 'revisit', label: 'Needs practice' },
    { id: 'weekly', label: 'Weekly activity' },
    { id: 'logins', label: 'Login history' },
  ] as const;

  return (
    <div className="guardian-learning" aria-label={learnerName + ' learning progress'}>
      <div className="guardian-learning-heading">
        <div>
          <p className="eyebrow">LEARNING SNAPSHOT</p>
          <h3>Progress from saved practice</h3>
        </div>
        <span className="guardian-period">All-time activity · Topic evidence: last 30 days</span>
      </div>
      <div className="guardian-metrics">
        <article><strong>{summary.attempts}</strong><span>Attempts</span></article>
        <article><strong>{summary.correct}</strong><span>Correct</span></article>
        <article><strong>{summary.incorrect}</strong><span>Incorrect</span></article>
        <article><strong>{summary.topicsPractised}</strong><span>Topics practised</span></article>
      </div>

      <div className="guardian-tabs" role="tablist" aria-label={learnerName + ' learning sections'}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
          >{tab.label}</button>
        ))}
      </div>

      {activeTab === 'progress' ? (
        <section role="tabpanel" aria-label="Progress">
          <div className="guardian-topic-section">
            <h4>Topic understanding evidence</h4>
            {summary.topicBreakdown.length ? (
              <div className="guardian-topic-table">
                {summary.topicBreakdown.map((topic) => (
                  <article key={topic.topic}>
                    <div><strong>{topic.topic}</strong><small>{topic.attempts} scored attempts · {topic.correct} correct · {topic.incorrect} incorrect</small></div>
                    <span>{topic.accuracy === null ? 'Not enough scored data' : topic.accuracy + '% correct'}</span>
                  </article>
                ))}
              </div>
            ) : <p className="guardian-empty-inline">No scored topic activity in the last 30 days yet.</p>}
          </div>
          <div className="guardian-topic-section">
            <h4>Recent learning activity</h4>
            {summary.recentActivity.length ? (
              <ul className="guardian-recent-list">
                {summary.recentActivity.map((item) => (
                  <li key={item.attemptId}>
                    <span className={item.outcome === 'correct' ? 'guardian-outcome is-correct' : item.outcome === 'incorrect' ? 'guardian-outcome is-incorrect' : 'guardian-outcome'} aria-hidden="true">
                      {item.outcome === 'correct' ? '✓' : item.outcome === 'incorrect' ? '↻' : '•'}
                    </span>
                    <span><strong>{item.topic}</strong><small>{formatActivityDate(item.createdAt)}</small></span>
                    <em>{item.outcome === 'correct' ? 'Correct' : item.outcome === 'incorrect' ? 'Try again' : 'Skipped'}</em>
                  </li>
                ))}
              </ul>
            ) : <p className="guardian-empty-inline">No saved practice activity yet.</p>}
          </div>
        </section>
      ) : null}

      {activeTab === 'strengths' ? (
        <section role="tabpanel" aria-label="Strengths" className="guardian-tab-panel">
          <h4>Topics showing encouraging evidence</h4>
          <p className="guardian-tab-description">A topic appears here after at least 3 scored attempts in the last 30 days and 80% or more correct answers.</p>
          {strengths.length ? (
            <div className="guardian-topic-table">
              {strengths.map((topic) => <article key={topic.topic}><div><strong>{topic.topic}</strong><small>{topic.attempts} scored attempts</small></div><span>{topic.accuracy}% correct</span></article>)}
            </div>
          ) : <p className="guardian-empty-inline">There is not enough recent evidence to highlight a topic yet. More practice will make this view more useful.</p>}
        </section>
      ) : null}

      {activeTab === 'revisit' ? (
        <section role="tabpanel" aria-label="Needs practice" className="guardian-tab-panel">
          <h4>Topics worth revisiting</h4>
          <p className="guardian-tab-description">A topic appears here when there are at least 2 incorrect answers and incorrect answers outnumber correct answers in the last 30 days.</p>
          {topicsToRevisit.length ? (
            <ul className="guardian-revisit-list">
              {topicsToRevisit.map((topic) => <li key={topic.topic}><span>{topic.topic}</span><small>{topic.incorrect} incorrect · {topic.correct} correct</small></li>)}
            </ul>
          ) : <p className="guardian-empty-inline">No topic currently meets this revisit signal. Keep exploring and check again after more practice.</p>}
        </section>
      ) : null}

      {activeTab === 'weekly' ? (
        <section role="tabpanel" aria-label="Weekly activity" className="guardian-tab-panel guardian-insight-card">
          <div className="guardian-card-heading">
            <div><h4>Weekly learning report</h4><p>{summary.activityDaysLast7} active days in the last 7</p></div>
            <strong>{days.reduce((total, day) => total + day.attempts, 0)} <small>attempts</small></strong>
          </div>
          <div className="guardian-week-bars">
            {days.map((day) => (
              <div className="guardian-week-day" key={day.key} aria-label={day.label + ': ' + day.attempts + ' attempts'}>
                <div className="guardian-week-track"><span style={{ height: day.attempts ? Math.max(10, day.attempts / maxAttempts * 100) + '%' : '3px' }} /></div>
                <small>{day.label}</small>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {activeTab === 'logins' ? (
        <section role="tabpanel" aria-label="Login history" className="guardian-tab-panel">
          <h4>Recent sign-in activity</h4>
          <p className="guardian-tab-description">Times are recorded when the learner opens their signed-in MEDHORA workspace.</p>
          {summary.loginHistory.length ? (
            <ul className="guardian-login-list">
              {summary.loginHistory.map((entry, index) => (
                <li key={entry + '-' + index}><span>Signed in</span><strong>{new Date(entry.replace(' ', 'T') + (entry.includes('Z') ? '' : 'Z')).toLocaleString()}</strong></li>
              ))}
            </ul>
          ) : <p className="guardian-empty-inline">No sign-in activity has been recorded yet.</p>}
        </section>
      ) : null}

      <ChildPickReasons user={user} learnerId={learnerId} />

      <p className="guardian-evidence-note">These are records of practice activity, not a fixed ability score or a complete measure of understanding. Topic signals are based on scored answers from the last 30 days.</p>
    </div>
  );
}

export function GuardianDashboard({ user, onSignOut }: Props) {
  const [children, setChildren] = useState<LinkedChild[]>([]);
  const [summaries, setSummaries] = useState<Record<string, ChildLearningSummary | null>>({});
  const [summaryErrors, setSummaryErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [exportResult, setExportResult] = useState<GuardianExportResult | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmWithdrawId, setConfirmWithdrawId] = useState<string | null>(null);
  const [boardNames, setBoardNames] = useState<Record<string, string>>({});

  const loadChildren = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchLinkedChildren(user);
      setChildren(data.children);
      const eligible = data.children.filter(hasAnalyticsConsent);
      const results = await Promise.all(eligible.map(async (child) => {
        try {
          return [child.learnerId, await fetchChildLearningSummary(user, child.learnerId)] as const;
        } catch (cause) {
          return [child.learnerId, cause instanceof Error ? cause.message : 'Learning summary is unavailable.'] as const;
        }
      }));
      const nextSummaries: Record<string, ChildLearningSummary | null> = {};
      const nextErrors: Record<string, string> = {};
      for (const [learnerId, result] of results) {
        if (typeof result === 'string') {
          nextSummaries[learnerId] = null;
          nextErrors[learnerId] = result;
        } else {
          nextSummaries[learnerId] = result;
        }
      }
      setSummaries(nextSummaries);
      setSummaryErrors(nextErrors);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '';
      setError(message.toLowerCase().includes('guardian access required')
        ? 'This account is not approved as a parent or guardian yet. Ask the team to approve the parent role, then sign in again.'
        : message || 'Could not load linked children.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadChildren();
  }, [loadChildren]);

  async function handleLink(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      setError('Enter the code shown on your child’s screen.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await linkChildByCode(user, trimmed);
      setCode('');
      setNotice('Child account linked. Choose the consent settings below when you are ready.');
      await loadChildren();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not link child account.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleConsent(child: LinkedChild) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const nextGranted = !hasAnalyticsConsent(child);
      await setChildConsent(user, child.learnerId, 'all', nextGranted);
      setConfirmWithdrawId(null);
      setNotice(nextGranted
        ? 'Practice and progress details are now on for this child.'
        : 'Consent withdrawn. Practice is paused for this child until you turn it back on.');
      await loadChildren();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update consent.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLeaderboard(child: LinkedChild, next: boolean) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const displayName = (boardNames[child.learnerId] ?? child.leaderboard?.displayName ?? '').trim();
      const result = await setLeaderboardOptIn(user, child.learnerId, next, next ? displayName : undefined);
      setNotice(next
        ? `Your child is on the streak board as "${result.displayName}".`
        : 'Your child is off the streak board.');
      await loadChildren();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not change the streak board setting.');
    } finally {
      setBusy(false);
    }
  }

  async function handleExport(learnerId: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = await exportChildData(user, learnerId);
      setExportResult(data);
      setNotice('Data export ready.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not export child data.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(learnerId: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await deleteChildData(user, learnerId);
      setConfirmDeleteId(null);
      setExportResult(null);
      setNotice('Child data deleted.');
      await loadChildren();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete child data.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="guardian-shell" aria-label="Parent dashboard">
      <div className="container guardian-container">
        <header className="guardian-page-heading">
          <div>
            <p className="eyebrow">FAMILY LEARNING SPACE</p>
            <h1>Parent Dashboard</h1>
            <p>See learning activity, celebrate progress and choose helpful next steps.</p>
          </div>
          <div className="guardian-heading-actions">
            <TextSizeControl />
            <button type="button" className="button-secondary" onClick={onSignOut}>Sign out</button>
          </div>
        </header>

        {error ? <p className="admin-error" role="alert">{error}</p> : null}
        {notice ? <p className="guardian-notice" role="status">{notice}</p> : null}

        <ParentOnboardingGuide
          linkedCount={children.length}
          consentedCount={children.filter(hasAnalyticsConsent).length}
          loading={loading}
        />

        <section className="guardian-link-panel">
          <div><p className="eyebrow">LINK A LEARNER</p><h2>Connect your child’s learning space</h2><p>Enter the one-time code shown in the child’s MEDHORA account.</p></div>
          <form onSubmit={handleLink}>
            <label className="sr-only" htmlFor="guardian-link-code">Child link code</label>
            <input id="guardian-link-code" type="text" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Enter the child code" maxLength={12} disabled={busy}/>
            <button type="submit" className="button-primary" disabled={busy}>{busy ? 'Please wait…' : 'Link child'}</button>
          </form>
        </section>

        <section className="guardian-children-section">
          <div className="guardian-section-heading"><div><p className="eyebrow">YOUR FAMILY</p><h2>Children’s learning</h2></div><span>{children.length} linked {children.length === 1 ? 'child' : 'children'}</span></div>
          {loading ? <p className="guardian-empty-state">Loading your linked children…</p> : null}
          {!loading && children.length === 0 ? (
            <div className="guardian-empty-state"><span aria-hidden="true">✦</span><h3>Your family learning space starts here</h3><p>Ask your child to sign in, open their consent panel and share the link code shown there.</p></div>
          ) : null}

          <div className="guardian-child-list">
            {children.map((child) => (
              <article className="guardian-child-card" key={child.learnerId}>
                <div className="guardian-child-heading">
                  <div><span className="guardian-child-avatar" aria-hidden="true">✦</span><div><h3>{child.fullName ?? 'Student account'}</h3><p>{child.primaryLevel ? 'Primary ' + child.primaryLevel : 'Level not set'}{child.mathsPathway ? ' · ' + child.mathsPathway : ''}</p></div></div>
                  <span className={hasAnalyticsConsent(child) ? 'guardian-consent is-active' : 'guardian-consent'}>Practice is {child.consentActive ? 'on' : 'paused'} · Progress details are {hasAnalyticsConsent(child) ? 'on' : 'off'}</span>
                </div>

                {hasAnalyticsConsent(child) ? (
                  summaries[child.learnerId] ? <LearningSummary summary={summaries[child.learnerId]!} learnerName={child.fullName ?? 'Learner'} user={user} learnerId={child.learnerId}/> :
                    <p className="guardian-empty-inline" role="status">{summaryErrors[child.learnerId] ?? 'Loading saved learning insights…'}</p>
                ) : (
                  <div className="guardian-consent-prompt"><strong>Progress details are off for this child.</strong><p>Turn on practice and progress details to see topics practised, recent activity and the weekly summary. You can switch this off again at any time.</p><LegalLinks lead="Read what turning this on means:" /></div>
                )}

                <div className="guardian-board">
                  <div>
                    <strong>Streak board</strong>
                    <p>The board shows the days in a row your child has practised, next to a display name you choose. It never shows scores, marks, answers or contact details, and only children whose parent said yes appear on it.</p>
                  </div>
                  <label htmlFor={'board-name-' + child.learnerId}>Display name on the board</label>
                  <input
                    id={'board-name-' + child.learnerId}
                    type="text"
                    maxLength={DISPLAY_NAME_MAX}
                    value={boardNames[child.learnerId] ?? child.leaderboard?.displayName ?? ''}
                    onChange={(event) => setBoardNames((current) => ({ ...current, [child.learnerId]: event.target.value }))}
                    placeholder="For example: Sunny S."
                    disabled={busy || !child.consentActive}
                  />
                  <div className="guardian-board-actions">
                    <button type="button" className="button-primary" onClick={() => void handleLeaderboard(child, true)} disabled={busy || !child.consentActive}>
                      {child.leaderboard?.optedIn ? 'Save display name' : 'Show on the streak board'}
                    </button>
                    {child.leaderboard?.optedIn ? (
                      <button type="button" className="button-secondary" onClick={() => void handleLeaderboard(child, false)} disabled={busy}>
                        Take off the board
                      </button>
                    ) : null}
                  </div>
                  {!child.consentActive ? <p className="guardian-board-note">Turn on practice consent first, then you can add your child to the board.</p> : null}
                  {child.consentActive && child.leaderboard?.optedIn ? <p className="guardian-board-note">On the board as “{child.leaderboard.displayName}”.</p> : null}
                </div>

                <div className="guardian-child-actions">
                  {hasAnalyticsConsent(child) ? (
                    confirmWithdrawId === child.learnerId ? (
                      <>
                        <button type="button" className="button-primary" onClick={() => void handleToggleConsent(child)} disabled={busy}>
                          Yes, stop practice
                        </button>
                        <button type="button" className="button-secondary" onClick={() => setConfirmWithdrawId(null)} disabled={busy}>
                          Keep practice on
                        </button>
                      </>
                    ) : (
                      <button type="button" className="button-primary" onClick={() => setConfirmWithdrawId(child.learnerId)} disabled={busy}>
                        Withdraw consent
                      </button>
                    )
                  ) : (
                    <button type="button" className="button-primary" onClick={() => void handleToggleConsent(child)} disabled={busy}>
                      Turn on practice and progress details
                    </button>
                  )}
                  <button type="button" className="button-secondary" onClick={() => void handleExport(child.learnerId)} disabled={busy}>Export data</button>
                  {confirmDeleteId === child.learnerId ? (
                    <button type="button" className="button-secondary" onClick={() => void handleDelete(child.learnerId)} disabled={busy}>Confirm delete</button>
                  ) : (
                    <button type="button" className="button-secondary" onClick={() => setConfirmDeleteId(child.learnerId)} disabled={busy}>Delete data</button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <LegalLinks lead="Read the" />

        {exportResult ? (
          <section className="guardian-export" aria-label="Exported child data">
            <h2>Exported data</h2>
            <pre>{JSON.stringify(exportResult, null, 2)}</pre>
          </section>
        ) : null}
      </div>
    </main>
  );
}
