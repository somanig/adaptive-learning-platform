import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import type { DailyTask, StudentProgress, StudentSummary } from '../lib/api';
import { useDialogFocus, useEscapeToClose } from '../lib/dialogFocus';
import { fetchWallet, type WalletPayload, type WalletSummary } from '../lib/worldApi';
import DailyTaskCard from './DailyTaskCard';
import TextSizeControl from './TextSizeControl';
import MasteryProgress from './MasteryProgress';
import TutorialLibrary from './TutorialLibrary';
import WorldWalletPanel from './WorldWalletPanel';
import ChillCorner from './ChillCorner';
import StoryLibrary from './StoryLibrary';
import PetShop from './PetShop';
import StudyCircle from './StudyCircle';
import LeaderboardPanel from './LeaderboardPanel';
import FriendsPanel from './FriendsPanel';
import StudentClassPage from './StudentClassPage';
import HelpContent from './HelpContent';
import './StudentAppShell.css';
import '../styles/world.css';

type Persona = 'student' | 'parent' | 'teacher';
type Profile = {
  persona: Persona;
  fullName: string;
  age: number;
  primaryLevel: number;
  mathsPathway: 'standard' | 'foundation' | null;
  practiseAsStudent: boolean;
};
type CurriculumRow = {
  subject: string;
  level: number;
  pathway: string;
  content_strand: string;
  sub_strand: string | null;
  topic: string;
  objective_code: string;
  objective_text: string;
};
type Props = {
  user: User;
  profile: Profile;
  topicRows: CurriculumRow[];
  curriculumId: string;
  onTopicChange: (topic: string) => void;
  summary: StudentSummary | null;
  summaryError: string;
  summaryLoading: boolean;
  progress?: StudentProgress | null;
  progressLoading?: boolean;
  daily?: DailyTask | null;
  dailyLoading?: boolean;
  onEditProfile: () => void;
  onSignOut: () => void;
  practiceContent: ReactNode;
};

const navigation = [
  ['Home', '⌂'], ['My class', '▣'], ['Levels & topics', '▦'], ['Practice', '✎'], ['Videos', '▶'],
  ['Chill corner', '☼'], ['Stories', '▤'], ['Pet shop', '♡'], ['Study circle', '◎'], ['Leaderboard', '★'], ['Friends', '☺'],
  ['Help', '?'],
] as const;

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'M';
}
function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || 'learner';
}
function prettyDate(value: string) {
  const date = new Date(value.replace(' ', 'T') + (value.includes('Z') ? '' : ''));
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function practiceMethodLabel(value: string | null) {
  const labels: Record<string, string> = {
    visual: 'Visual models', guided: 'Guided learning', independent: 'Independent practice',
    'error-detective': 'Find the mistake', puzzle: 'Puzzle challenge', 'real-world': 'Real-world problems',
    'two-ways': 'Solve it two ways', mastery: 'Mastery quiz',
  };
  return value ? labels[value] ?? 'Practice method' : 'Method not recorded';
}

export default function StudentAppShell(props: Props) {
  const {
    user, profile, topicRows, curriculumId, onTopicChange, summary,
    onEditProfile, onSignOut, summaryError, summaryLoading, practiceContent,
    progress = null, progressLoading = false,
    daily = null, dailyLoading = false,
  } = props;
  const [view, setView] = useState('Home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [pointsOpen, setPointsOpen] = useState(false);
  const [wallet, setWallet] = useState<WalletPayload | null>(null);
  const [walletLoading, setWalletLoading] = useState(true);
  const [walletError, setWalletError] = useState('');
  const [toast, setToast] = useState('');
  const [streakOpen, setStreakOpen] = useState(false);
  const [strand, setStrand] = useState('All strands');
  const [areaAnnouncement, setAreaAnnouncement] = useState('');
  const mainRef = useRef<HTMLElement | null>(null);
  const lastView = useRef(view);
  const tutorDialog = useDialogFocus(tutorOpen, () => setTutorOpen(false));
  const donateDialog = useDialogFocus(donateOpen, () => setDonateOpen(false));

  useEscapeToClose(pointsOpen || streakOpen || updatesOpen || menuOpen, () => {
    setPointsOpen(false);
    setStreakOpen(false);
    setUpdatesOpen(false);
    setMenuOpen(false);
  });

  const groupedTopics = useMemo(() => {
    const groups = new Map<string, CurriculumRow[]>();
    topicRows.forEach((row) => groups.set(row.content_strand, [...(groups.get(row.content_strand) ?? []), row]));
    return [...groups.entries()];
  }, [topicRows]);
  const activeTopic = topicRows.find((row) => row.topic === curriculumId) ?? topicRows[0];
  const accuracy = new Map((summary?.accuracyByTopic ?? []).map((item) => [item.topic, item.accuracy]));
  const pathwayLabel = profile.mathsPathway ? (profile.mathsPathway === 'standard' ? 'Standard' : 'Foundation') : 'Common';
  const levelLabel = `Primary ${profile.primaryLevel}`;
  const closeDrawer = () => setDrawerOpen(false);
  const navigate = (name: string) => { setView(name); closeDrawer(); setMenuOpen(false); };

  const refreshWallet = useCallback(async () => {
    setWalletLoading(true);
    setWalletError('');
    try {
      setWallet(await fetchWallet(user));
    } catch (cause) {
      setWalletError(cause instanceof Error ? cause.message : 'Your points are unavailable.');
    } finally {
      setWalletLoading(false);
    }
  }, [user]);

  useEffect(() => { void refreshWallet(); }, [refreshWallet]);

  useEffect(() => {
    const onPointsChanged = () => { void refreshWallet(); };
    window.addEventListener('medhora:points-changed', onPointsChanged);
    return () => window.removeEventListener('medhora:points-changed', onPointsChanged);
  }, [refreshWallet]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (lastView.current === view) return;
    lastView.current = view;
    setAreaAnnouncement(`${view} opened`);
    mainRef.current?.focus();
  }, [view]);

  const onWalletChange = useCallback((next: WalletSummary) => {
    setWallet((current) => (current ? { ...current, ...next } : { ...next, history: [] }));
    setWalletLoading(false);
    setWalletError('');
  }, []);
  const onToast = useCallback((message: string) => setToast(message), []);
  const worldProps = { user, wallet, onWalletChange, onToast, onNavigate: navigate };
  const pointsBalance = wallet?.balance ?? summary?.points ?? 0;

  function chooseTopic(topic: string) {
    onTopicChange(topic);
    navigate('Practice');
  }

  return (
    <div className="mh-app">
      <a className="mh-skip-link" href="#mh-main">Skip to main content</a>
      <p className="mh-sr-only" aria-live="polite">{areaAnnouncement}</p>
      {drawerOpen && <button className="mh-backdrop" aria-label="Close navigation" onClick={closeDrawer} />}
      <aside className={`mh-sidebar ${drawerOpen ? 'is-open' : ''}`} aria-label="Main navigation">
        <div className="mh-brand">
          <span className="mh-logo" aria-hidden="true">✦</span>
          <span>Medhora</span>
          <button className="mh-close-drawer" aria-label="Close navigation" onClick={closeDrawer}>×</button>
        </div>
        <nav className="mh-nav" aria-label="Learning areas">
          {navigation.map(([name, icon]) => (
            <button
              key={name}
              className={view === name ? 'active' : ''}
              aria-current={view === name ? 'page' : undefined}
              onClick={() => navigate(name)}
            >
              <span aria-hidden="true">{icon}</span>{name}
            </button>
          ))}
          {/* The progress, next steps and starting check pages are their own routes, so they are links. */}
          <a className="mh-nav-link" href="/progress" onClick={closeDrawer}>
            <span aria-hidden="true">◎</span>Progress
          </a>
          <a className="mh-nav-next-step" href="/next-steps" onClick={closeDrawer}>
            <span aria-hidden="true">➜</span>What to do next
          </a>
          <a className="mh-nav-starting-check" href="/starting-check" onClick={closeDrawer}>
            <span aria-hidden="true">◈</span>Starting check
          </a>
        </nav>
        <div className="mh-sidebar-bottom">
          <div className="mh-free-pill"><span aria-hidden="true">◇</span> 100% Free</div>
          <button className="mh-support" onClick={() => setDonateOpen(true)}>♡ <span>Support Medhora</span></button>
          <small>Learning stays free for everyone.</small>
        </div>
      </aside>

      <div className="mh-main">
        <header className="mh-topbar">
          <div className="mh-topbar-left">
            <button className="mh-menu-button" aria-label="Open navigation" onClick={() => setDrawerOpen(true)}>☰</button>
            <div>
              <p className="mh-greeting">Good day, {firstName(profile.fullName)}</p>
              <button className="mh-level-link" onClick={() => navigate('Levels & topics')}>
                {levelLabel} · {pathwayLabel} <span aria-hidden="true">›</span>
              </button>
            </div>
          </div>
          <div className="mh-topbar-actions">
            <TextSizeControl />
            <div className="mh-popover-wrap">
              <button className="mh-pill mh-gold" onClick={() => setPointsOpen(!pointsOpen)} aria-expanded={pointsOpen}>
                ◉ {pointsBalance} pts
              </button>
              {pointsOpen && (
                <WorldWalletPanel
                  wallet={wallet}
                  loading={walletLoading}
                  error={walletError}
                  onRefresh={() => void refreshWallet()}
                  onNavigate={(name) => { setPointsOpen(false); navigate(name); }}
                />
              )}
            </div>
            <div className="mh-popover-wrap">
              <button className="mh-pill mh-gold" onClick={() => setStreakOpen(!streakOpen)} aria-expanded={streakOpen}>
                ♨ {summary?.streakDays ?? 0} {(summary?.streakDays ?? 0) === 1 ? 'day' : 'days'} streak
              </button>
              {streakOpen && (
                <div className="mh-popover">
                  <strong>Daily streak</strong>
                  <p>
                    {summary && summary.attempts > 0
                      ? 'Consecutive days in Singapore time with at least one answered question.'
                      : '0 day streak so far. Answer a question today to start your streak.'}
                  </p>
                </div>
              )}
            </div>
            <div className="mh-popover-wrap">
              <button className="mh-icon-button" aria-label="Updates" onClick={() => setUpdatesOpen(!updatesOpen)}>♧<i /></button>
              {updatesOpen && <div className="mh-popover"><strong>Updates</strong><p>You are all caught up. New updates will appear here.</p></div>}
            </div>
            <div className="mh-popover-wrap">
              <button className="mh-avatar" aria-label="Account menu" aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => setMenuOpen(!menuOpen)}>{initials(profile.fullName)}</button>
              {menuOpen && <div className="mh-popover mh-account-menu">
                <strong>{profile.fullName}</strong><small>{user.email}</small>
                <button onClick={() => { onEditProfile(); setMenuOpen(false); }}>Change level & topic</button>
                <button onClick={() => { setMenuOpen(false); navigate('Study circle'); }}>Study circle settings</button>
                <button onClick={() => { setMenuOpen(false); setDonateOpen(true); }}>Support Medhora</button>
                <button onClick={onSignOut}>Sign out</button>
              </div>}
            </div>
          </div>
        </header>

        <main className="mh-content" id="mh-main" ref={mainRef} tabIndex={-1}>
          {view === 'Home' && <>
            <div className="mh-welcome-row">
              <div><p className="mh-eyebrow">YOUR LEARNING SPACE</p><h1>Ready for a little progress?</h1><p className="mh-muted">Small steps add up. Pick up where you left off.</p></div>
              <div className="mh-profile-chip"><span>YOUR LEARNING LEVEL</span><strong>{levelLabel}</strong><small>{pathwayLabel} Mathematics</small></div>
            </div>
            <section className="mh-hero">
              <div className="mh-hero-copy">
                <p className="mh-hero-kicker">NEXT LESSON · {activeTopic?.content_strand ?? 'MATHEMATICS'}</p>
                <h2>{activeTopic?.topic ?? 'Choose a topic to begin'}</h2>
                <p>{activeTopic ? `Continue building your understanding of ${activeTopic.topic.toLowerCase()} with practice matched to your saved level.` : 'Your curriculum topics will appear here.'}</p>
                <div className="mh-hero-actions">
                  <button className="mh-button-white" onClick={() => navigate('Practice')}>Continue lesson <span>→</span></button>
                  <button className="mh-button-ghost" onClick={() => navigate('Videos')}>Explore videos</button>
                </div>
              </div>
              <div className="mh-bar-visual" aria-label="Illustration of a four-part bar model">
                <svg viewBox="0 0 300 180" role="img" aria-label="Four equal parts in a bar model">
                  <rect x="22" y="54" width="256" height="48" rx="9" fill="rgba(255,255,255,.16)" stroke="rgba(255,255,255,.8)" strokeWidth="2"/>
                  {[0,1,2,3].map((part) => <g key={part}><rect x={25 + part * 63} y="57" width="60" height="42" rx="5" fill={part < 3 ? '#c4b5fd' : 'rgba(255,255,255,.12)'}/>{part > 0 && <path d={`M${85 + (part-1)*63} 56v44`} stroke="rgba(255,255,255,.7)" strokeWidth="2"/>}</g>)}
                  <text x="150" y="132" textAnchor="middle" fill="white" fontSize="13" fontWeight="700">A visual way to think</text>
                  <text x="150" y="151" textAnchor="middle" fill="rgba(255,255,255,.75)" fontSize="10">Illustrative bar model</text>
                </svg>
              </div>
            </section>

            <DailyTaskCard daily={daily} loading={dailyLoading} onStart={() => navigate('Practice')} />

            <div className="mh-home-grid">
              <section className="mh-card mh-mastery-card">
                <div className="mh-card-heading"><div><p className="mh-eyebrow">YOUR LEARNING EVIDENCE</p><h2>Mastery & progress</h2></div><span className="mh-evidence-tag">Saved practice only</span></div>
                <div className="mh-strand-tabs">
                  {['All strands', ...groupedTopics.map(([name]) => name)].map((name) => <button key={name} className={strand === name ? 'selected' : ''} onClick={() => setStrand(name)}>{name}</button>)}
                </div>
                <MasteryProgress progress={progress} loading={progressLoading} />
                {summaryLoading ? <p className="mh-muted">Loading saved learning evidence…</p> : summaryError ? <p className="mh-error" role="alert">{summaryError}</p> : summary?.accuracyByTopic.length ? <div className="mh-progress-list">
                  {summary.accuracyByTopic.filter((item) => strand === 'All strands' || groupedTopics.some(([name, items]) => name === strand && items.some((topic) => topic.topic === item.topic))).map((item) => <div className="mh-progress-row" key={item.topic}>
                    <div><span>{item.topic}</span><strong>{item.accuracy === null ? 'Not enough data' : `${item.accuracy}%`}</strong></div>
                    <div className="mh-progress-track"><span style={{ width: `${item.accuracy ?? 0}%` }} /></div>
                    <small>{item.correct} correct · {item.incorrect} incorrect</small>
                  </div>)}
                </div> : <div className="mh-empty-inline"><span>✧</span><div><strong>Your learning evidence will grow here</strong><p>After you practise, this card will show saved results by topic. No progress is guessed.</p></div></div>}
                <div className="mh-card-foot"><span>✓ Based on saved answers</span><span>◷ Updated when you practise</span><span>↗ No self-ratings</span></div>
              </section>
              <section className="mh-card mh-tutor-card">
                <div className="mh-tutor-icon">✧</div><p className="mh-eyebrow">A LITTLE HELP</p><h2>AI Tutor</h2>
                <p>Stuck on a step? Hints and guided examples will be available here when the tutor is connected.</p>
                <button className="mh-outline-button" onClick={() => setTutorOpen(true)}>Open tutor <span>→</span></button>
                <small>Coming soon · Not yet connected</small>
              </section>
            </div>

            <section className="mh-card mh-recent-card">
              <div className="mh-card-heading"><div><p className="mh-eyebrow">YOUR ACTIVITY</p><h2>Recent work</h2></div><button className="mh-text-link" onClick={() => navigate('Levels & topics')}>Browse levels & topics →</button></div>
              {summaryLoading ? <p className="mh-muted">Loading recent activity…</p> : summaryError ? <p className="mh-error" role="alert">{summaryError}</p> : summary?.recentAttempts.length ? <div className="mh-recent-list">{summary.recentAttempts.map((item) => <div className="mh-recent-row" key={item.attemptId}>
                <span className="mh-recent-icon">✎</span><div><strong>{item.topic}</strong><small>{prettyDate(item.createdAt)} · {item.outcome === 'correct' ? 'Correct' : 'Try again'} · {practiceMethodLabel(item.practiceMethod)}</small></div><b className={item.outcome === 'correct' ? 'is-correct' : 'is-review'}>{item.outcome === 'correct' ? 'Correct' : 'Review'}</b>
              </div>)}</div> : <div className="mh-empty-inline"><span>◷</span><div><strong>No saved practice yet</strong><p>Your recent questions will appear here after your first practice session.</p></div><button className="mh-button-primary" onClick={() => navigate('Practice')}>Start practising</button></div>}
            </section>

            <div className="mh-doorways">
              {(['Chill corner','Stories','Pet shop','Study circle','Leaderboard','Friends'] as const).map((name, index) => <button key={name} className="mh-doorway" onClick={() => navigate(name)}><span>{['☼','▤','♡','◎','★','☺'][index]}</span><div><strong>{name}</strong><small>{['Relax and reset','Read learning stories','Care for your companion','Focus with your class','See your class streaks','Friends in your class'][index]}</small></div><b>→</b></button>)}
            </div>
          </>}

          {view === 'My class' && <StudentClassPage user={user} />}

          {view === 'Levels & topics' && <>
            <div className="mh-page-heading"><p className="mh-eyebrow">YOUR CURRICULUM</p><h1>Levels & topics</h1><p>Choose a topic from your saved Singapore Mathematics curriculum.</p></div>
            <section className="mh-card mh-level-picker">
              <div className="mh-level-pills">{[1,2,3,4,5,6].map((level) => <button key={level} className={profile.primaryLevel === level ? 'selected' : ''} onClick={onEditProfile}>P{level}</button>)}</div>
              {profile.primaryLevel >= 5 && <div className="mh-pathway-toggle"><span>Pathway</span><strong>{pathwayLabel}</strong><button onClick={onEditProfile}>Change</button></div>}
              <p className="mh-muted">Showing Singapore MOE Primary {profile.primaryLevel} Mathematics topics{profile.primaryLevel >= 5 ? ` · ${pathwayLabel}` : ''}.</p>
            </section>
            <div className="mh-topic-grid">{groupedTopics.map(([name, items]) => <section className="mh-strand-group" key={name}><p className="mh-eyebrow">{name}</p><div className="mh-topic-cards">{items.map((item) => {
              const pct = accuracy.get(item.topic);
              return <button key={item.topic} className={curriculumId === item.topic ? 'mh-topic-card selected' : 'mh-topic-card'} onClick={() => chooseTopic(item.topic)}>
                <small>{item.sub_strand ?? name}</small><strong>{item.topic}</strong><span>{pct === undefined ? 'Not assessed yet' : `${pct}% from saved answers`}</span><i><b style={{ width: `${pct ?? 0}%` }} /></i><em>Choose practice →</em>
              </button>;
            })}</div></section>)}</div>
          </>}

          {view === 'Practice' && practiceContent}

          {view === 'Videos' && (
            <TutorialLibrary level={profile.primaryLevel} pathway={profile.mathsPathway} />
          )}

          {view === 'Chill corner' && <ChillCorner {...worldProps} />}
          {view === 'Stories' && <StoryLibrary {...worldProps} />}
          {view === 'Pet shop' && <PetShop {...worldProps} />}
          {view === 'Study circle' && <StudyCircle {...worldProps} />}
          {view === 'Leaderboard' && <LeaderboardPanel {...worldProps} />}
          {view === 'Friends' && <FriendsPanel {...worldProps} />}
          {view === 'Help' && (
            <section aria-label="Help and questions">
              <h1>Help and questions</h1>
              <HelpContent workspace="student" />
            </section>
          )}
        </main>
      </div>


      {tutorOpen && <div className="mh-drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setTutorOpen(false); }}>
        <aside className="mh-tutor-drawer" role="dialog" aria-modal="true" aria-labelledby="mh-tutor-title" ref={tutorDialog} tabIndex={-1}><div className="mh-modal-heading"><div><p className="mh-eyebrow">{levelLabel} · {pathwayLabel}</p><h2 id="mh-tutor-title">AI Tutor</h2></div><button aria-label="Close tutor" onClick={() => setTutorOpen(false)}>×</button></div><div className="mh-tutor-empty"><span>✧</span><strong>Your tutor is getting ready</strong><p>The AI Tutor is not connected yet. It will be able to give topic-matched hints and examples when it is available.</p></div><div className="mh-tutor-input"><input disabled aria-label="Tutor message" placeholder="Tutor chat coming soon" /><button disabled>Send</button></div></aside>
      </div>}

      {toast && <div className="mh-toast" role="status" aria-live="polite">{toast}</div>}

      {donateOpen && <div className="mh-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDonateOpen(false); }}>
        <section className="mh-modal" role="dialog" aria-modal="true" aria-labelledby="mh-donate-title" ref={donateDialog} tabIndex={-1}><p className="mh-eyebrow">KEEP LEARNING OPEN</p><h2 id="mh-donate-title">Support Medhora</h2><p>Supporting Medhora is voluntary. Learning stays free for every child, and nothing changes in your lessons, points or progress whether or not anyone supports it.</p><div className="mh-donation-choice"><strong>Supporting is a grown-up choice</strong><p>Children never need to pay. A parent or guardian can see the support options and the record of any donation with their own account.</p></div><div className="mh-modal-actions"><a className="mh-button-primary mh-button-link" href="/donate" onClick={() => setDonateOpen(false)}>See support options</a><button className="mh-modal-cancel" onClick={() => setDonateOpen(false)}>Return to Medhora</button></div></section>
      </div>}

    </div>
  );
}
