import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged } from 'firebase/auth';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { GuardianDashboard } from '../components/GuardianDashboard';
import { getFirebaseAuth, signOutMedhora } from '../lib/firebase';
import { medhoraRequest, type StudentSummary } from '../lib/api';

const faqs = [
  { q: 'How do I access the MEDHORA pilot?', a: 'Choose Create account or Sign in. The current practice experience uses Google sign-in through Firebase. Once signed in, you can start a Mathematics practice session.' },
  { q: 'Which levels and pathways are included?', a: 'The curriculum covers Primary 1 to Primary 6. Primary 1 to 4 share a common pathway. Primary 5 and 6 include Standard and Foundation pathways.' },
  { q: 'What kind of questions will I see?', a: 'Practice includes numeric and multiple-choice questions. MEDHORA marks your answer and shows the correct answer with step-by-step working.' },
  { q: 'Is a parent workspace available?', a: 'Parents can link a child, review saved Mathematics practice activity and topic-level evidence when analytics consent is active. Teacher workspaces are not part of this pilot yet.' },
  { q: 'How is learning data handled?', a: 'Sign-in is handled by Firebase. Practice requests go through the MEDHORA Worker and saved learning activity stays in the shared application database. Do not share your sign-in details.' },
];

function Sparkle({ size = 22 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.5 14.8 9.2 21.5 12l-6.7 2.8L12 21.5l-2.8-6.7L2.5 12l6.7-2.8L12 2.5Z" fill="currentColor"/></svg>;
}

export function StudentHome({ user }: { user: User }) {
  const [signingOut, setSigningOut] = useState(false);
  const [summary, setSummary] = useState<StudentSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');
  useEffect(() => {
    let active = true;
    medhoraRequest<StudentSummary>(user, '/api/me/summary').then((data) => { if (active) setSummary(data); })
      .catch((error: unknown) => { if (active) setSummaryError(error instanceof Error ? error.message : 'Learning summary is unavailable.'); })
      .finally(() => { if (active) setSummaryLoading(false); });
    return () => { active = false; };
  }, [user]);
  const activeDates = new Set(summary?.activityDatesLast7 ?? []);
  const learningWeek = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(); date.setUTCHours(0, 0, 0, 0); date.setUTCDate(date.getUTCDate() - 6 + index);
    return { key: date.toISOString().slice(0, 10), label: date.toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' }) };
  });
  const displayName = user.displayName?.trim().split(/\s+/)[0] || 'learner';
  async function handleSignOut() {
    setSigningOut(true);
    try {
      const auth = await getFirebaseAuth();
      await signOutMedhora(auth);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="student-home">
      <header className="student-topbar">
        <div className="container student-topbar-inner">
          <a href="/" aria-label="MEDHORA home"><span className="brand-mark"><Sparkle size={21}/></span><span className="brand-word">MEDHORA</span></a>
          <div className="student-topbar-actions"><span className="student-streak" title="Days with saved practice activity in the last seven days"><span aria-hidden="true">✦</span> {summaryLoading ? "Loading activity…" : summary ? summary.activityDaysLast7 + " active days" : "Activity unavailable"}</span><button className="student-bell" type="button" disabled aria-label="Notifications are not available yet">♧</button><div className="student-account"><span className="student-avatar">{(user.displayName || user.email || 'S').charAt(0).toUpperCase()}</span><span className="student-email">{user.displayName || user.email}</span><button onClick={handleSignOut} disabled={signingOut} className="text-button">{signingOut ? 'Signing out…' : 'Sign out'}</button></div></div>
        </div>
      </header>
      <main className="container student-content student-dashboard">
        <div className="student-welcome">
          <div><p className="eyebrow">YOUR LEARNING SPACE</p><h1>Welcome back, {displayName} <span aria-hidden="true">✦</span></h1><p className="student-intro">Big discoveries start with small steps. Choose where you would like to begin today.</p></div>
          <div className="student-picker-group"><a className="student-level-chip" href="/practice"><span>YOUR LEVEL</span><strong>Choose in practice <span aria-hidden="true">⌄</span></strong><small>Your selected level is set when you begin</small></a><a className="student-level-chip subject-picker" href="/practice"><span>SUBJECT</span><strong>Mathematics <span aria-hidden="true">⌄</span></strong><small>First available learning area</small></a></div>
        </div>
        <section className="student-hero">
          <div className="student-hero-copy"><span className="hero-kicker">YOUR PERSONAL LEARNING JOURNEY</span><h2>A little practice.<br/>A big step forward.</h2><p>Your next discovery is waiting. Work through a question, learn from the feedback and build understanding one step at a time.</p><a className="button-primary" href="/practice">Continue Mathematics practice <span aria-hidden="true">→</span></a><small>Start with a topic and level that suit your learning journey.</small></div>
          <div className="student-orbit" aria-hidden="true"><div className="orbit-ring"/><div className="orbit-core"><Sparkle size={52}/></div><span className="orbit-dot dot-one"/><span className="orbit-dot dot-two"/><span className="orbit-dot dot-three"/></div>
        </section>
        <section className="student-summary" aria-labelledby="student-summary-title">
          <div className="student-section-heading"><div><p className="eyebrow">YOUR LEARNING SNAPSHOT</p><h2 id="student-summary-title">Your progress, at a glance</h2></div><span className="student-data-note">{summaryLoading ? 'Loading your saved learning…' : summaryError || 'From your saved practice activity'}</span></div>
          <div className="student-summary-grid">
            <article><span className="summary-icon lilac">✦</span><strong>{summary ? summary.attempts : '—'}</strong><span>Practice attempts</span><small>All saved attempts</small></article>
            <article><span className="summary-icon mint">✓</span><strong>{summary ? summary.correct : '—'}</strong><span>Correct answers</span><small>Recorded as correct</small></article>
            <article><span className="summary-icon peach">↗</span><strong>{summary ? summary.incorrect : '—'}</strong><span>Incorrect answers</span><small>Questions to revisit</small></article>
            <article><span className="summary-icon sky">◈</span><strong>{summary ? summary.topicsPractised : '—'}</strong><span>Topics explored</span><small>Distinct curriculum topics</small></article>
            <article><span className="summary-icon lilac">◷</span><strong>{summary ? summary.activityDaysLast7 : '—'}</strong><span>Active days</span><small>In the last seven days</small></article>
          </div>
        </section>
        <section className="student-next-card">
          <div className="student-next-art" aria-hidden="true"><span>½</span><i>+</i><span>½</span></div>
          <div className="student-next-copy"><p className="eyebrow">YOUR NEXT SMALL WIN</p><h2>Choose a topic to explore</h2><p>Pick a Mathematics topic and start with a question. Your learning activity can guide what comes next.</p><div className="student-meta"><span>Mathematics</span><span>Guided practice</span></div><a className="button-primary" href="/practice">Choose a topic <span aria-hidden="true">→</span></a></div>
          <div className="student-learning-cycle" aria-label="Learning journey"><span>Discover</span><i>›</i><span>Understand</span><i>›</i><span>Practise</span><i>›</i><span>Grow</span></div>
        </section>
        <div className="student-content-grid">
          <section className="student-section-card"><div className="student-section-heading"><div><p className="eyebrow">YOUR MATHEMATICS JOURNEY</p><h2>Grow topic by topic</h2></div><a href="/practice" className="text-link">Open practice →</a></div><div className="student-topic-grid">{summary?.accuracyByTopic.length ? summary.accuracyByTopic.map((topic) => <article key={topic.topic}><span className="topic-icon lilac">∑</span><div><h3>{topic.topic}</h3><p>{topic.correct} correct · {topic.incorrect} incorrect</p></div><span className="topic-status">{topic.accuracy === null ? 'No scored answers' : topic.accuracy + '% accuracy'}</span></article>) : <div className="student-empty-state compact"><span className="empty-sparkle">✦</span><div><h3>{summaryLoading ? 'Loading topic insights' : summaryError ? 'Topic insights unavailable' : 'Your topic journey starts here'}</h3><p>{summaryError || 'Complete practice questions and your saved topic insights will appear here.'}</p></div></div>}</div></section>
          <section className="student-section-card"><div className="student-section-heading"><div><p className="eyebrow">LITTLE STEPS, REAL PROGRESS</p><h2>Recent activity</h2></div></div>{summary?.recentAttempts.length ? <div className="student-recent-list">{summary.recentAttempts.map((attempt) => <article key={attempt.attemptId}><span className="recent-outcome">{attempt.outcome === 'correct' ? '✓' : attempt.outcome === 'incorrect' ? '↗' : '·'}</span><div><strong>{attempt.topic}</strong><small>{new Date(attempt.createdAt.replace(' ', 'T') + (attempt.createdAt.endsWith('Z') ? '' : 'Z')).toLocaleString()}</small></div><span className="recent-result">{attempt.outcome}</span></article>)}</div> : <div className="student-activity-empty"><span className="empty-sparkle">✦</span><div><h3>{summaryLoading ? 'Loading your activity' : summaryError ? 'Activity unavailable' : 'No saved practice yet'}</h3><p>{summaryError || 'Your completed practice will appear here after you answer questions.'}</p></div></div>}</section>
        </div>
        <section className="student-guidance"><div className="guidance-icon"><Sparkle size={25}/></div><div className="guidance-main"><p className="eyebrow">A LITTLE HELP, A LOT OF CLARITY</p><h2>Every question is a chance to understand more.</h2><p>Use practice questions, helpful feedback and worked steps to make sense of each idea.</p><div className="guidance-prompts"><a href="/practice">I want to practise a topic <span>→</span></a><a href="/practice">I want to learn from worked steps <span>→</span></a></div></div><a href="/practice" className="button-light">Start practising <span aria-hidden="true">→</span></a></section>
        <section className="student-week-card"><div className="student-section-heading"><div><p className="eyebrow">A LITTLE EVERY DAY</p><h2>Your learning week</h2></div><span className="student-data-note">{summaryLoading ? 'Loading activity…' : summary ? summary.activityDaysLast7 + ' of 7 days with practice' : summaryError || 'Activity unavailable'}</span></div><div className="student-week-days" aria-label="Saved practice activity over the last seven days">{learningWeek.map((day) => <div key={day.key}><span>{day.label}</span><i className={activeDates.has(day.key) ? 'is-active' : ''}>{activeDates.has(day.key) ? '✓' : '·'}</i></div>)}</div><p>{summary?.activityDaysLast7 ? 'These days are based on your saved practice attempts.' : summaryLoading ? 'Your saved practice days will appear here.' : summaryError || 'No practice activity has been recorded in the last seven days.'}</p></section>
        <section className="student-lesson-card"><div className="lesson-art" aria-hidden="true"><span>½</span><b>+</b><span>½</span></div><div><p className="eyebrow">LEARN THROUGH EXAMPLES</p><h2>See the thinking behind the answer.</h2><p>Worked steps are available as part of Mathematics practice. Choose a topic to explore an example question.</p><a href="/practice" className="text-link">Explore worked steps →</a></div></section>
        <section className="student-quote"><span aria-hidden="true">✦</span><p>Understanding grows one thoughtful step at a time.</p><small>THE MEDHORA LEARNING APPROACH</small></section>
        <section className="student-mission"><span aria-hidden="true">♡</span><div><h2>Learning is for everyone. It always will be.</h2><p>MEDHORA is free for students, families and educators.</p></div><strong>Always free</strong></section>
      </main>
      <Footer/>
    </div>
  );
}

export default function LandingPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [workspaceUserId, setWorkspaceUserId] = useState<string | null>(null);
  const [workspacePersona, setWorkspacePersona] = useState<'parent' | 'student' | 'teacher'>('student');
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    getFirebaseAuth().then((auth) => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, (nextUser) => {
        setUser(nextUser);
        setAuthChecked(true);
        if (!nextUser) setWorkspaceUserId(null);
      });
    }).catch(() => { if (active) setAuthChecked(true); });
    return () => { active = false; unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setWorkspaceUserId(null);
    medhoraRequest<{ profile: { persona?: string } | null }>(user, '/api/me/profile')
      .then(({ profile }) => {
        if (!active) return;
        setWorkspacePersona(profile?.persona === 'parent' ? 'parent' : profile?.persona === 'teacher' ? 'teacher' : 'student');
      })
      .catch(() => {
        if (active) setWorkspacePersona('student');
      })
      .finally(() => {
        if (active) setWorkspaceUserId(user.uid);
      });
    return () => { active = false; };
  }, [user]);

  async function handleWorkspaceSignOut() {
    const auth = await getFirebaseAuth();
    await signOutMedhora(auth);
  }

  if (authChecked && user && workspaceUserId !== user.uid) {
    return <main className="guardian-shell"><div className="guardian-loading">Loading your MEDHORA workspace…</div></main>;
  }
  if (authChecked && user && workspacePersona === 'parent') {
    return <GuardianDashboard user={user} onSignOut={() => void handleWorkspaceSignOut()}/>;
  }
  if (authChecked && user && workspacePersona === 'teacher') {
    return <main className="guardian-shell"><div className="guardian-loading">Opening your teacher workspace…</div></main>;
  }
  if (authChecked && user) return <StudentHome user={user}/>;

  return (
    <div className="landing-page nova-landing">
      <div className="aurora-blob aurora-one" aria-hidden="true"/>
      <div className="aurora-blob aurora-two" aria-hidden="true"/>
      <div className="aurora-blob aurora-three" aria-hidden="true"/>
      <Header menuOpen={menuOpen} onMenuToggle={() => setMenuOpen((open) => !open)} onNavigate={() => setMenuOpen(false)}/>
      <main id="landing-main" tabIndex={-1}>
        <section className="nova-hero">
          <div className="container nova-hero-inner">
            <span className="announcement-pill"><span className="announcement-dot"/> FREE PILOT <i/> SINGAPORE MOE PRIMARY MATHEMATICS <span aria-hidden="true">→</span></span>
            <h1>Build understanding.<br/><span>One step at a time.</span></h1>
            <p className="hero-description">Personalised Primary Mathematics practice, instant marking and step-by-step answers — designed to help every learner understand the next step.</p>
            <div className="hero-actions">
              <a href="/practice" className="button-primary">Create account / Sign in <span aria-hidden="true">↗</span></a>
              <a href="#how-it-works" className="button-secondary">See how it works</a>
            </div>
            <div className="proof-row" aria-label="MEDHORA pilot facts">
              <span><Sparkle size={15}/> Primary 1 to 6</span><i/>
              <span>Standard &amp; Foundation</span><i/>
              <span>288 learning objectives</span><i/>
              <span>Free pilot</span>
            </div>

            <div className="preview-shell">
              <div className="preview-card" role="figure" aria-label="Illustrative MEDHORA practice screen">
                <div className="preview-topbar">
                  <div className="preview-window-dots"><i/><i/><i/></div>
                  <div className="preview-brand"><span className="preview-brand-mark"><Sparkle size={14}/></span><strong>MEDHORA</strong><small>· PRACTICE EXAMPLE</small></div>
                  <div className="preview-tabs" aria-label="Preview sections"><span className="is-active">Practice</span><span>Progress</span><span>Levels</span></div>
                </div>
                <div className="preview-content">
                  <div className="preview-question">
                    <div className="preview-label-row"><span className="preview-kicker">ILLUSTRATIVE QUESTION</span><span className="preview-tag">Primary 6 · Standard · Algebra</span></div>
                    <h2>Solve for <em>x</em></h2>
                    <div className="preview-equation">3x + 5 = 20</div>
                    <div className="preview-answer-row"><div className="preview-answer">Your answer <strong>x = ?</strong></div><span className="preview-status">Example answer</span></div>
                    <div className="preview-feedback"><span className="preview-checkmark">✓</span><div><strong>Worked answer example</strong><small>Follow each step to see how the answer is found.</small></div></div>
                    <ol className="preview-steps"><li><span>01</span><code>3x + 5 = 20</code><small>Start with the equation.</small></li><li><span>02</span><code>3x = 20 − 5</code><small>Subtract 5 from both sides.</small></li><li><span>03</span><code>3x = 15</code><small>Simplify the right side.</small></li><li className="step-final"><span>04</span><code>x = 5</code><small>Divide both sides by 3.</small></li></ol>
                  </div>
                  <aside className="preview-aside">
                    <div className="preview-aside-card">
                      <span className="preview-kicker">LEARNING FOCUS</span>
                      <div className="preview-focus-icon">∑</div>
                      <h3>Algebra</h3>
                      <p>One topic at a time, with feedback that explains the method.</p>
                      <span className="preview-mini-pill">Primary Mathematics</span>
                    </div>
                    <div className="preview-aside-card preview-path-card">
                      <span className="preview-kicker">A CLEAR NEXT STEP</span>
                      <div className="preview-path"><span>Question</span><i aria-hidden="true">↓</i><span>Feedback</span><i aria-hidden="true">↓</i><span>Next practice</span></div>
                    </div>
                    <div className="preview-aside-card preview-progress-card">
                      <span className="preview-kicker">PROGRESS CARD EXAMPLE</span>
                      <h3>Learning over time</h3>
                      <div className="preview-progress-visual">
                        <div>
                          <svg viewBox="0 0 210 58" role="img" aria-label="Illustrative progress chart with no learner data">
                            <defs><linearGradient id="preview-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#A78BFA" stopOpacity=".38"/><stop offset="100%" stopColor="#A78BFA" stopOpacity="0"/></linearGradient></defs>
                            <path d="M2 48 C25 44 29 30 52 34 S84 42 105 25 S140 34 161 16 S190 20 208 6 L208 58 L2 58Z" fill="url(#preview-area)"/>
                            <path d="M2 48 C25 44 29 30 52 34 S84 42 105 25 S140 34 161 16 S190 20 208 6" fill="none" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round"/>
                          </svg>
                          <div className="preview-bars"><i/><i/><i/></div>
                        </div>
                        <div className="preview-ring" aria-hidden="true"><span>EX</span></div>
                      </div>
                      <small className="preview-illustration-note">Illustrative layout only — no learner metrics.</small>
                    </div>
                  </aside>
                </div>
                <div className="preview-footnote"><span>Example screen only</span><span>Not a learner record or progress report</span></div>
              </div>
            </div>
          </div>
        </section>

        <section className="nova-section features-section" id="features">
          <div className="container">
            <div className="nova-section-heading">
              <p className="eyebrow">MADE FOR UNDERSTANDING</p>
              <h2>Everything starts with<br/><span>the right next step.</span></h2>
              <p>Clear practice, useful feedback and a curriculum built around Singapore Primary Mathematics.</p>
            </div>
            <div className="bento-grid">
              <article className="bento-card bento-wide">
                <div className="bento-copy"><span className="bento-icon">✦</span><p className="eyebrow">ADAPTIVE PRACTICE</p><h3>Practice that responds to learning.</h3><p>Answers and attempts provide evidence that helps guide the next practice step. No permanent ability labels — just opportunities to understand more.</p></div>
                <div className="adaptive-flow"><div><span>01</span><strong>Try a question</strong><small>Work it through</small></div><b aria-hidden="true">→</b><div><span>02</span><strong>See feedback</strong><small>Understand the method</small></div><b aria-hidden="true">→</b><div><span>03</span><strong>Keep learning</strong><small>Choose the next step</small></div></div>
              </article>
              <article className="bento-card bento-small">
                <span className="bento-icon mint-icon">✓</span><p className="eyebrow">INSTANT MARKING</p><h3>Know how you did.</h3><p>Answers are checked and feedback appears right after you respond.</p>
                <div className="mini-marking"><span>Answer checked</span><strong>✓</strong></div>
              </article>
              <article className="bento-card bento-small">
                <span className="bento-icon peach-icon">≡</span><p className="eyebrow">WORKED STEPS</p><h3>See how it works.</h3><p>Step-by-step answers make the method easier to follow.</p>
                <div className="mini-steps"><i/><i/><i/></div>
              </article>
              <article className="bento-card bento-small">
                <span className="bento-icon blue-icon">◈</span><p className="eyebrow">CURRICULUM COVERAGE</p><h3>Topic by topic.</h3><p>Practice is mapped to 288 Singapore MOE Primary Mathematics learning objectives.</p>
                <div className="mini-objectives"><strong>288</strong><span>learning objectives</span></div>
              </article>
              <article className="bento-card bento-small">
                <span className="bento-icon violet-icon">1–6</span><p className="eyebrow">PRIMARY LEVELS</p><h3>From Primary 1 to 6.</h3><p>Move through the six primary levels with curriculum-aligned practice.</p>
                <div className="level-pills"><span>P1</span><span>P2</span><span>P3</span><span>P4</span><span>P5</span><span>P6</span></div>
              </article>
              <article className="bento-card bento-small">
                <span className="bento-icon mint-icon">↗</span><p className="eyebrow">P5 &amp; P6 PATHWAYS</p><h3>Standard or Foundation.</h3><p>Primary 5 and 6 include both pathways, reflecting the syllabus structure.</p>
                <div className="pathway-pills"><span>Standard</span><span>Foundation</span></div>
              </article>
            </div>
          </div>
        </section>

        <section className="nova-section how-section" id="how-it-works">
          <div className="container">
            <div className="nova-section-heading centered-heading">
              <p className="eyebrow">HOW IT WORKS</p>
              <h2>Three steps.<br/><span>One clearer learning journey.</span></h2>
              <p>Start simply. Focus on one topic. Learn from every answer.</p>
            </div>
            <div className="three-steps">
              <article className="three-step-card"><span className="step-number">01</span><div className="three-step-icon">↗</div><h3>Choose your level</h3><p>Sign in and select a Primary level and the right pathway for Primary 5 or 6.</p></article>
              <article className="three-step-card"><span className="step-number">02</span><div className="three-step-icon">∑</div><h3>Practise one topic</h3><p>Work through curriculum-aligned questions and submit your answer.</p></article>
              <article className="three-step-card"><span className="step-number">03</span><div className="three-step-icon">✓</div><h3>Learn from feedback</h3><p>See instant marking and worked steps, then choose what to practise next.</p></article>
            </div>
          </div>
        </section>

        <section className="numbers-section" id="results">
          <div className="container numbers-panel">
            <div className="numbers-intro"><p className="eyebrow">THE CURRICULUM AT A GLANCE</p><h2>A clear foundation<br/>for every step.</h2></div>
            <div className="number-stat"><strong>288</strong><span>learning objectives<br/>in the curriculum map</span></div>
            <div className="number-stat"><strong>6</strong><span>Primary levels<br/>from P1 to P6</span></div>
            <div className="number-stat"><strong>2</strong><span>pathways for<br/>Primary 5 and 6</span></div>
          </div>
        </section>

        <section className="levels-section" id="levels">
          <div className="container levels-panel">
            <div><p className="eyebrow">PRIMARY 1 TO PRIMARY 6</p><h2>One curriculum.<br/><span>Pathways where the syllabus calls for them.</span></h2><p>Primary 1 to 4 share a common pathway. Primary 5 and 6 include Standard and Foundation learning objectives.</p></div>
            <div className="levels-visual"><div className="level-row"><span>Primary 1–4</span><strong>Common pathway</strong></div><div className="level-row"><span>Primary 5–6</span><div><strong>Standard</strong><strong>Foundation</strong></div></div><small>Aligned to the Singapore MOE Primary Mathematics syllabus.</small></div>
          </div>
        </section>

        <section className="nova-section faq-section" id="faq">
          <div className="container faq-container">
            <div className="nova-section-heading centered-heading"><p className="eyebrow">GOOD TO KNOW</p><h2>Questions, <span>answered.</span></h2><p>Useful details before you begin the free pilot.</p></div>
            <div className="faq-list">{faqs.map((faq, index) => <article id={index === 4 ? "data-and-privacy" : undefined} className={`faq-item ${openFaq === index ? 'is-open' : ''}`} key={faq.q}><button type="button" className="faq-question" aria-expanded={openFaq === index} aria-controls={`faq-answer-${index}`} onClick={() => setOpenFaq(openFaq === index ? null : index)}>{faq.q}<span aria-hidden="true">+</span></button><div className="faq-answer-wrap" id={`faq-answer-${index}`} aria-hidden={openFaq !== index}><p className="faq-answer">{faq.a}</p></div></article>)}</div>
          </div>
        </section>

        <section className="closing-section nova-closing">
          <div className="container closing-panel">
            <span className="closing-sparkle"><Sparkle size={25}/></span>
            <p className="eyebrow">FREE PILOT · SINGAPORE MOE PRIMARY MATHEMATICS</p>
            <h2>Ready to take<br/><span>your next step?</span></h2>
            <p>Start with a topic, learn from the feedback and build understanding one question at a time.</p>
            <a href="/practice" className="button-primary">Create account / Sign in <span aria-hidden="true">↗</span></a>
            <small>Sign in securely with Google through Firebase.</small>
          </div>
        </section>
      </main>
      <Footer/>
    </div>
  );
}
