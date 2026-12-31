import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import type { StudentSummary } from '../lib/api';
import './StudentAppShell.css';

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
type Question = {
  text: string;
  format: 'numeric' | 'multiple_choice';
  answer: string;
  steps: string[];
  difficulty: string;
  misconceptionTag: string;
  choices?: string[];
};
type Result = { outcome: string; correctAnswer: string; steps: string[] };
type Props = {
  user: User;
  profile: Profile;
  topicRows: CurriculumRow[];
  curriculumId: string;
  onTopicChange: (topic: string) => void;
  question: Question | null;
  curriculumTitle: string;
  answer: string;
  onAnswerChange: (answer: string) => void;
  result: Result | null;
  loading: boolean;
  error: string;
  summary: StudentSummary | null;
  summaryError: string;
  summaryLoading: boolean;
  onLoadNext: () => void;
  onCheckAnswer: () => void;
  onEditProfile: () => void;
  onSignOut: () => void;
};

const navigation = [
  ['Home', '⌂'], ['Levels & topics', '▦'], ['Practice', '✎'], ['Videos', '▶'],
  ['Chill corner', '☼'], ['Stories', '▤'], ['Pet shop', '♡'], ['Study circle', '◎'],
] as const;

const videoPlaylist = 'UUt9SZgFExNwWTH5T_JnyF-A';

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

export default function StudentAppShell(props: Props) {
  const {
    user, profile, topicRows, curriculumId, onTopicChange, question, curriculumTitle,
    answer, onAnswerChange, result, loading, error, summary, onLoadNext, onCheckAnswer,
    onEditProfile, onSignOut, summaryError, summaryLoading,
  } = props;
  const [view, setView] = useState('Home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [pointsOpen, setPointsOpen] = useState(false);
  const [streakOpen, setStreakOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [strand, setStrand] = useState('All strands');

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
  const announce = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 3000); };

  function chooseTopic(topic: string) {
    onTopicChange(topic);
    setModeOpen(true);
  }

  return (
    <div className="mh-app">
      {drawerOpen && <button className="mh-backdrop" aria-label="Close navigation" onClick={closeDrawer} />}
      <aside className={`mh-sidebar ${drawerOpen ? 'is-open' : ''}`} aria-label="Main navigation">
        <div className="mh-brand">
          <span className="mh-logo" aria-hidden="true">✦</span>
          <span>Medhora</span>
          <button className="mh-close-drawer" aria-label="Close navigation" onClick={closeDrawer}>×</button>
        </div>
        <nav className="mh-nav">
          {navigation.map(([name, icon]) => (
            <button key={name} className={view === name ? 'active' : ''} onClick={() => navigate(name)}>
              <span aria-hidden="true">{icon}</span>{name}
            </button>
          ))}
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
            <div className="mh-popover-wrap">
              <button className="mh-pill mh-gold" onClick={() => setPointsOpen(!pointsOpen)} aria-expanded={pointsOpen}>◉ Points unavailable</button>
              {pointsOpen && <div className="mh-popover"><strong>Points economy</strong><p>Points will appear here when the learning rewards system is connected.</p><button onClick={() => { setPointsOpen(false); navigate('Practice'); }}>Go to Practice</button></div>}
            </div>
            <div className="mh-popover-wrap">
              <button className="mh-pill mh-gold" onClick={() => setStreakOpen(!streakOpen)} aria-expanded={streakOpen}>♨ Streak unavailable</button>
              {streakOpen && <div className="mh-popover"><strong>Practice streak</strong><p>Your streak will appear when daily streak tracking is available.</p></div>}
            </div>
            <div className="mh-popover-wrap">
              <button className="mh-icon-button" aria-label="Updates" onClick={() => setUpdatesOpen(!updatesOpen)}>♧<i /></button>
              {updatesOpen && <div className="mh-popover"><strong>Updates</strong><p>You are all caught up. New updates will appear here.</p></div>}
            </div>
            <div className="mh-popover-wrap">
              <button className="mh-avatar" aria-label="Account menu" onClick={() => setMenuOpen(!menuOpen)}>{initials(profile.fullName)}</button>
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

        <main className="mh-content">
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
                  <button className="mh-button-white" onClick={() => { navigate('Practice'); setModeOpen(true); }}>Continue lesson <span>→</span></button>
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

            <div className="mh-home-grid">
              <section className="mh-card mh-mastery-card">
                <div className="mh-card-heading"><div><p className="mh-eyebrow">YOUR LEARNING EVIDENCE</p><h2>Mastery & progress</h2></div><span className="mh-evidence-tag">Saved practice only</span></div>
                <div className="mh-strand-tabs">
                  {['All strands', ...groupedTopics.map(([name]) => name)].map((name) => <button key={name} className={strand === name ? 'selected' : ''} onClick={() => setStrand(name)}>{name}</button>)}
                </div>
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
                <span className="mh-recent-icon">✎</span><div><strong>{item.topic}</strong><small>{prettyDate(item.createdAt)} · {item.outcome === 'correct' ? 'Correct' : 'Try again'}</small></div><b className={item.outcome === 'correct' ? 'is-correct' : 'is-review'}>{item.outcome === 'correct' ? 'Correct' : 'Review'}</b>
              </div>)}</div> : <div className="mh-empty-inline"><span>◷</span><div><strong>No saved practice yet</strong><p>Your recent questions will appear here after your first practice session.</p></div><button className="mh-button-primary" onClick={() => navigate('Practice')}>Start practising</button></div>}
            </section>

            <div className="mh-doorways">
              {(['Chill corner','Stories','Pet shop'] as const).map((name, index) => <button key={name} className="mh-doorway" onClick={() => navigate(name)}><span>{['☼','▤','♡'][index]}</span><div><strong>{name}</strong><small>{['Relax and reset','Read learning stories','Care for your companion'][index]}</small></div><b>→</b></button>)}
            </div>
          </>}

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

          {view === 'Practice' && <>
            <div className="mh-page-heading"><p className="mh-eyebrow">MATHEMATICS · {levelLabel.toUpperCase()}</p><h1>Practice</h1><p>Questions follow your saved level, pathway and selected topic.</p></div>
            <section className="mh-card mh-practice-card">
              <div className="mh-practice-top"><span>Practice question · Quick quiz</span><span className="mh-progress-label">{result ? 'Answer checked' : question ? 'In progress' : 'Ready when you are'}</span></div>
              <label className="mh-field-label" htmlFor="mh-topic-select">Topic</label>
              <select id="mh-topic-select" className="mh-topic-select" value={curriculumId} onChange={(event) => onTopicChange(event.target.value)}>
                {topicRows.map((topic) => <option key={topic.topic} value={topic.topic}>{topic.topic}</option>)}
              </select>
              <div className="mh-practice-meta">{levelLabel} · {pathwayLabel} · {curriculumId || 'Choose a topic'}</div>
              <div className="mh-practice-progress"><span style={{ width: result ? '100%' : question ? '55%' : '0%' }} /></div>
              {question ? <>
                <p className="mh-question-title">{curriculumTitle}</p><p className="mh-question-text">{question.text}</p>
                {question.format === 'multiple_choice' ? <div className="mh-answer-choices">{question.choices?.map((choice) => <label key={choice}><input type="radio" name="mh-answer" value={choice} checked={answer === choice} onChange={() => onAnswerChange(choice)} />{choice}</label>)}</div> : <input className="mh-answer-input" aria-label="Your answer" value={answer} onChange={(event) => onAnswerChange(event.target.value)} placeholder="Type your answer" />}
                {!result && <button className="mh-button-primary" onClick={onCheckAnswer} disabled={loading || !answer.trim()}>{loading ? 'Checking…' : 'Check my answer'}</button>}
                {result && <div className={result.outcome === 'correct' ? 'mh-feedback is-correct' : 'mh-feedback is-review'}>
                  <strong>{result.outcome === 'correct' ? 'That is correct!' : 'Let’s work through it.'}</strong>
                  {result.outcome !== 'correct' && <p>Correct answer: {result.correctAnswer}</p>}
                  <ol>{result.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
                  <button className="mh-button-primary" onClick={onLoadNext} disabled={loading}>Next question</button>
                </div>}
              </> : <div className="mh-practice-empty"><span>✦</span><h2>Ready for your next question?</h2><p>Start a question from {curriculumId || 'your chosen topic'}. The question is requested for the exact curriculum row and your saved level.</p><button className="mh-button-primary" onClick={onLoadNext} disabled={loading || !curriculumId}>{loading ? 'Loading…' : 'Start quick quiz'}</button></div>}
              {error && <p className="mh-error" role="alert">{error}</p>}
              <div className="mh-practice-actions"><button className="mh-outline-button" onClick={() => setTutorOpen(true)}>Ask tutor for a hint</button><button className="mh-text-link" onClick={() => navigate('Levels & topics')}>Change topic</button></div>
            </section>
          </>}

          {view === 'Videos' && <>
            <div className="mh-page-heading"><p className="mh-eyebrow">WATCH & LEARN</p><h1>Teaching videos</h1><p>Maths songs and visual explanations from Numberock.</p></div>
            <div className="mh-video-grid">
              {[
                ['Place value','Ones, tens and hundreds','Understand how digits represent value.'],
                ['Fractions','Fractions as division','Connect fractions with division.'],
                ['Geometry','Angles and shapes','Explore common shapes and angles.'],
              ].map(([category,title,description]) => <button className="mh-video-card" key={title} onClick={() => setVideoOpen(true)}><span className="mh-video-art">▶</span><small>{category}</small><strong>{title}</strong><p>{description}</p><em>Open Numberock videos →</em></button>)}
            </div>
            <p className="mh-source-note">Videos are provided by Numberock. Choose a video in the embedded channel playlist.</p>
          </>}

          {['Chill corner','Stories','Pet shop','Study circle'].includes(view) && <section className="mh-coming-card">
            <span className="mh-coming-icon">{view === 'Chill corner' ? '☼' : view === 'Stories' ? '▤' : view === 'Pet shop' ? '♡' : '◎'}</span>
            <p className="mh-eyebrow">A FUTURE MEDHORA FEATURE</p><h1>{view}</h1>
            <p>This space is part of the Medhora learning plan, but it is not connected yet. No points, stories, pets or group rankings are being simulated.</p>
            <span className="mh-coming-status">Coming soon · No learner data is collected here</span>
            <button className="mh-button-primary" onClick={() => navigate('Home')}>Back to Home</button>
          </section>}
        </main>
      </div>

      {modeOpen && <div className="mh-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModeOpen(false); }}>
        <section className="mh-modal" role="dialog" aria-modal="true" aria-labelledby="mh-mode-title">
          <p className="mh-eyebrow">{levelLabel} · {pathwayLabel}</p><h2 id="mh-mode-title">Choose how to practise</h2><p className="mh-muted">{curriculumId}</p>
          <button className="mh-mode-option" onClick={() => { setModeOpen(false); navigate('Practice'); onLoadNext(); }}><strong>Quick quiz</strong><span>Short questions with instant marking</span><b>Available →</b></button>
          <div className="mh-mode-option is-disabled"><strong>Word problems</strong><span>Real-life stories with working</span><b>Coming soon</b></div>
          <div className="mh-mode-option is-disabled"><strong>Step-by-step guided</strong><span>Solve together with gentle hints</span><b>Coming soon</b></div>
          <button className="mh-modal-cancel" onClick={() => setModeOpen(false)}>Cancel</button>
        </section>
      </div>}

      {videoOpen && <div className="mh-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setVideoOpen(false); }}>
        <section className="mh-modal mh-video-modal" role="dialog" aria-modal="true" aria-labelledby="mh-video-title">
          <div className="mh-modal-heading"><div><p className="mh-eyebrow">NUMBEROCK</p><h2 id="mh-video-title">Maths video library</h2></div><button aria-label="Close video" onClick={() => setVideoOpen(false)}>×</button></div>
          <div className="mh-video-frame"><iframe title="Numberock maths videos" src={`https://www.youtube-nocookie.com/embed/videoseries?list=${videoPlaylist}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div>
          <div className="mh-modal-actions"><a className="mh-outline-button" href="https://www.youtube.com/@NUMBEROCKLLC" target="_blank" rel="noreferrer">Open on YouTube</a><button className="mh-button-primary" onClick={() => setVideoOpen(false)}>Done watching</button></div>
        </section>
      </div>}

      {tutorOpen && <div className="mh-drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setTutorOpen(false); }}>
        <aside className="mh-tutor-drawer" role="dialog" aria-modal="true" aria-labelledby="mh-tutor-title"><div className="mh-modal-heading"><div><p className="mh-eyebrow">{levelLabel} · {pathwayLabel}</p><h2 id="mh-tutor-title">AI Tutor</h2></div><button aria-label="Close tutor" onClick={() => setTutorOpen(false)}>×</button></div><div className="mh-tutor-empty"><span>✧</span><strong>Your tutor is getting ready</strong><p>The AI Tutor is not connected yet. It will be able to give topic-matched hints and examples when it is available.</p></div><div className="mh-tutor-input"><input disabled aria-label="Tutor message" placeholder="Tutor chat coming soon" /><button disabled>Send</button></div></aside>
      </div>}

      {donateOpen && <div className="mh-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDonateOpen(false); }}>
        <section className="mh-modal" role="dialog" aria-modal="true" aria-labelledby="mh-donate-title"><p className="mh-eyebrow">KEEP LEARNING OPEN</p><h2 id="mh-donate-title">Support Medhora</h2><p>Donations are voluntary. Learning on Medhora stays free.</p><div className="mh-disabled-donation">Public PayNow donations are disabled pending verification.</div><button className="mh-button-primary" onClick={() => setDonateOpen(false)}>Return to Medhora</button></section>
      </div>}

      {toast && <div className="mh-toast" role="status">{toast}</div>}
    </div>
  );
}
