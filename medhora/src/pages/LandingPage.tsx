import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged } from 'firebase/auth';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { getFirebaseAuth, signOutMedhora } from '../lib/firebase';
import { medhoraRequest, type StudentSummary } from '../lib/api';

const subjects = [
  { name: 'Mathematics', description: 'Build understanding, practise problem-solving and grow step by step.', icon: '∑', tone: 'lilac', status: 'First learning area' },
  { name: 'Science', description: 'Explore ideas, ask questions and make sense of the world.', icon: '✳', tone: 'mint', status: 'Expanding to this subject' },
  { name: 'English', description: 'Strengthen reading, writing and communication skills.', icon: 'Aa', tone: 'peach', status: 'Expanding to this subject' },
];

const faqs = [
  { q: 'What is MEDHORA?', a: 'MEDHORA is an adaptive learning platform designed to support students across school subjects and learning stages, from Primary through Secondary education.' },
  { q: 'Which subjects can I study?', a: 'Mathematics is the first learning area being built. Science, English and additional subjects are part of the wider MEDHORA vision and will be introduced as they become ready.' },
  { q: 'Does MEDHORA support Secondary school?', a: 'Yes. The platform is designed to grow from Primary into Secondary education. The currently available practice experience is the initial Primary Mathematics pilot.' },
  { q: 'Is MEDHORA free?', a: 'Yes. MEDHORA is intended to remain free for students, parents and teachers. There are no subscriptions or paywalls.' },
  { q: 'How does adaptive learning work?', a: 'MEDHORA uses evidence from learning activity to guide practice. It aims to help students build understanding at a suitable pace without assigning permanent ability labels.' },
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
            <article><span className="summary-icon peach">◈</span><strong>{summary ? summary.topicsPractised : '—'}</strong><span>Topics explored</span><small>Distinct curriculum topics</small></article>
            <article><span className="summary-icon sky">↗</span><strong>{summary ? summary.activityDaysLast7 : '—'}</strong><span>Active days</span><small>In the last seven days</small></article>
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
      });
    }).catch(() => { if (active) setAuthChecked(true); });
    return () => { active = false; unsubscribe(); };
  }, []);

  if (authChecked && user) return <StudentHome user={user}/>;

  return (
    <div className="landing-page">
      <Header menuOpen={menuOpen} onMenuToggle={() => setMenuOpen((open) => !open)} onNavigate={() => setMenuOpen(false)}/>
      <main>
        <section className="landing-hero">
          <div className="hero-glow hero-glow-one"/><div className="hero-glow hero-glow-two"/>
          <div className="container hero-inner">
            <a className="announcement-pill" href="#subjects"><span className="announcement-dot"/> A learning journey from Primary to Secondary <span aria-hidden="true">→</span></a>
            <h1>Every subject.<br/><span>Every learner.</span><br/>Every step forward.</h1>
            <p className="hero-description">A more thoughtful way to learn, built around each student. Discover, understand and grow across subjects from Primary through Secondary.</p>
            <div className="hero-actions"><a href="/practice" className="button-primary">Start learning <span aria-hidden="true">→</span></a><a href="#how-it-works" className="button-secondary">Discover MEDHORA</a></div>
            <div className="hero-trust"><span><Sparkle size={15}/> Always free for learners</span><i/><span>Designed to grow with every student</span></div>
            <div className="hero-art" aria-label="Illustration of a learning journey"><div className="art-card art-card-main"><div className="art-card-top"><span className="art-mini-logo"><Sparkle size={17}/></span><span>YOUR LEARNING JOURNEY</span></div><div className="art-big-symbol">∑</div><div className="art-line art-line-long"/><div className="art-line art-line-short"/><div className="art-subject-pills"><span>Maths</span><span>Science</span><span>English</span></div></div><div className="art-float art-float-one">✦</div><div className="art-float art-float-two">Aa</div><div className="art-float art-float-three">＋</div><div className="art-orbit"/></div>
          </div>
        </section>
        <section className="subject-section" id="subjects"><div className="container"><div className="section-heading centered"><p className="eyebrow">LEARNING THAT GROWS WITH YOU</p><h2>One learning space. Many possibilities.</h2><p>Start with the foundations and keep growing into new subjects and school stages.</p></div><div className="subject-grid public-subject-grid">{subjects.map((subject) => <article className="subject-card" key={subject.name}><div className={`subject-icon ${subject.tone}`}>{subject.icon}</div><span className="subject-status">{subject.status}</span><h3>{subject.name}</h3><p>{subject.description}</p></article>)}</div><p className="availability-note">Mathematics practice is the first learning experience. Science, English and Secondary pathways are part of the wider platform vision and will be introduced as they are ready.</p></div></section>
        <section className="audience-section" aria-labelledby="audience-title"><div className="container"><div className="section-heading centered"><p className="eyebrow">A LEARNING COMMUNITY</p><h2 id="audience-title">Supporting the people around every learner.</h2><p>MEDHORA is being built with students, families and educators in mind.</p></div><div className="audience-grid"><article className="audience-card family"><span className="audience-icon">♡</span><p className="eyebrow">FOR PARENTS &amp; GUARDIANS</p><h3>See learning beyond the marks.</h3><p>We are developing clear topic-level insights, learning updates and practical next steps to help families support understanding.</p><span className="audience-status">Family workspace in development</span></article><article className="audience-card educator"><span className="audience-icon">✳</span><p className="eyebrow">FOR TEACHERS &amp; EDUCATORS</p><h3>Make classroom insight more useful.</h3><p>We are planning class-wide topic insights, misconception patterns and differentiated practice that support teaching decisions.</p><span className="audience-status">Educator workspace in development</span></article></div></div></section>
        <section className="how-section" id="how-it-works"><div className="container"><div className="section-heading centered"><p className="eyebrow">A CLEARER WAY TO LEARN</p><h2>Small steps. Strong foundations.</h2><p>Learning should feel understandable, encouraging and purposeful.</p></div><div className="steps-grid"><article className="step-card"><span className="step-number">01</span><div className="step-icon lilac">◈</div><h3>Choose where to begin</h3><p>Start with the learning level and topic that match your current journey.</p></article><article className="step-card"><span className="step-number">02</span><div className="step-icon mint">✳</div><h3>Understand through practice</h3><p>Work through questions, learn from feedback and build understanding.</p></article><article className="step-card"><span className="step-number">03</span><div className="step-icon peach">↗</div><h3>Grow with every step</h3><p>Use learning evidence to guide what to practise next, without fixed labels.</p></article></div></div></section>
        <section className="adaptive-section" id="features"><div className="container adaptive-panel"><div className="adaptive-copy"><p className="eyebrow">MADE FOR REAL LEARNING</p><h2>Not every learner follows the same path.</h2><p>MEDHORA is designed to respond to how a student works through learning — supporting steady progress, useful feedback and the right next challenge.</p><a href="/practice" className="button-light">Explore a practice session <span aria-hidden="true">→</span></a></div><div className="adaptive-visual" aria-hidden="true"><div className="path-node node-a">Discover</div><div className="path-node node-b">Understand</div><div className="path-node node-c">Practise</div><div className="path-node node-d">Grow</div><div className="path-line"/></div></div></section>
        <section className="faq-section" id="faq"><div className="container faq-layout"><div><p className="eyebrow">GOOD TO KNOW</p><h2>A few things you might be wondering.</h2><p>Clear answers about the MEDHORA learning experience.</p></div><div className="faq-list">{faqs.map((faq, index) => <article className={`faq-item ${openFaq === index ? 'is-open' : ''}`} key={faq.q}><button type="button" className="faq-question" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? null : index)}>{faq.q}<span>{openFaq === index ? '−' : '+'}</span></button>{openFaq === index && <p className="faq-answer">{faq.a}</p>}</article>)}</div></div></section>
        <section className="closing-section"><div className="container closing-panel"><span className="closing-sparkle"><Sparkle size={28}/></span><p className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</p><h2>Learning is for everyone.<br/><span>It always will be.</span></h2><p>Take the next step in your learning journey with MEDHORA.</p><a href="/practice" className="button-primary">Begin your learning journey <span aria-hidden="true">→</span></a><small>Always free. Built to help every learner grow.</small></div></section>
      </main>
      <Footer/>
    </div>
  );
}
