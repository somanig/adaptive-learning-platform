import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged } from 'firebase/auth';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { getFirebaseAuth, signOutMedhora } from '../lib/firebase';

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

function StudentHome({ user }: { user: User }) {
  const [signingOut, setSigningOut] = useState(false);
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
          <div className="student-account"><span className="student-avatar">{(user.displayName || user.email || 'S').charAt(0).toUpperCase()}</span><span className="student-email">{user.displayName || user.email}</span><button onClick={handleSignOut} disabled={signingOut} className="text-button">{signingOut ? 'Signing out…' : 'Sign out'}</button></div>
        </div>
      </header>
      <main className="container student-content">
        <p className="eyebrow">YOUR LEARNING SPACE</p>
        <h1>Welcome back, {displayName} <span aria-hidden="true">✦</span></h1>
        <p className="student-intro">A little progress, one thoughtful step at a time.</p>
        <section className="student-hero">
          <div className="student-hero-copy"><span className="hero-kicker">YOUR NEXT SMALL WIN</span><h2>Ready to discover something new?</h2><p>Choose a learning area and begin at a pace that works for you.</p><a className="button-primary" href="/practice">Start Mathematics practice <span aria-hidden="true">→</span></a><small>Start with a topic and level that suit your learning journey.</small></div>
          <div className="student-orbit" aria-hidden="true"><div className="orbit-ring"/><div className="orbit-core"><Sparkle size={52}/></div><span className="orbit-dot dot-one"/><span className="orbit-dot dot-two"/><span className="orbit-dot dot-three"/></div>
        </section>
        <section className="home-section"><div className="section-heading"><div><p className="eyebrow">EXPLORE AND LEARN</p><h2>Your subjects</h2></div><span className="section-note">Growing with you</span></div><div className="subject-grid">{subjects.map((subject) => <article className="subject-card" key={subject.name}><div className={`subject-icon ${subject.tone}`}>{subject.icon}</div><span className="subject-status">{subject.status}</span><h3>{subject.name}</h3><p>{subject.description}</p>{subject.name === 'Mathematics' ? <a href="/practice" className="subject-link">Open practice <span aria-hidden="true">→</span></a> : <span className="subject-coming">More learning experiences are being developed</span>}</article>)}</div></section>
        <section className="empty-progress"><div className="empty-progress-icon">✧</div><div><p className="eyebrow">YOUR JOURNEY</p><h2>Your learning story starts here</h2><p>Your activity and progress will appear here as you complete learning activities. There are no scores or progress figures to show yet.</p></div><a href="/practice" className="button-secondary">Choose a maths topic</a></section>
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
        <section className="how-section" id="how-it-works"><div className="container"><div className="section-heading centered"><p className="eyebrow">A CLEARER WAY TO LEARN</p><h2>Small steps. Strong foundations.</h2><p>Learning should feel understandable, encouraging and purposeful.</p></div><div className="steps-grid"><article className="step-card"><span className="step-number">01</span><div className="step-icon lilac">◈</div><h3>Choose where to begin</h3><p>Start with the learning level and topic that match your current journey.</p></article><article className="step-card"><span className="step-number">02</span><div className="step-icon mint">✳</div><h3>Understand through practice</h3><p>Work through questions, learn from feedback and build understanding.</p></article><article className="step-card"><span className="step-number">03</span><div className="step-icon peach">↗</div><h3>Grow with every step</h3><p>Use learning evidence to guide what to practise next, without fixed labels.</p></article></div></div></section>
        <section className="adaptive-section" id="features"><div className="container adaptive-panel"><div className="adaptive-copy"><p className="eyebrow">MADE FOR REAL LEARNING</p><h2>Not every learner follows the same path.</h2><p>MEDHORA is designed to respond to how a student works through learning — supporting steady progress, useful feedback and the right next challenge.</p><a href="/practice" className="button-light">Explore a practice session <span aria-hidden="true">→</span></a></div><div className="adaptive-visual" aria-hidden="true"><div className="path-node node-a">Discover</div><div className="path-node node-b">Understand</div><div className="path-node node-c">Practise</div><div className="path-node node-d">Grow</div><div className="path-line"/></div></div></section>
        <section className="faq-section" id="faq"><div className="container faq-layout"><div><p className="eyebrow">GOOD TO KNOW</p><h2>A few things you might be wondering.</h2><p>Clear answers about the MEDHORA learning experience.</p></div><div className="faq-list">{faqs.map((faq, index) => <article className={`faq-item ${openFaq === index ? 'is-open' : ''}`} key={faq.q}><button type="button" className="faq-question" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? null : index)}>{faq.q}<span>{openFaq === index ? '−' : '+'}</span></button>{openFaq === index && <p className="faq-answer">{faq.a}</p>}</article>)}</div></div></section>
        <section className="closing-section"><div className="container closing-panel"><span className="closing-sparkle"><Sparkle size={28}/></span><p className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</p><h2>Learning is for everyone.<br/><span>It always will be.</span></h2><p>Take the next step in your learning journey with MEDHORA.</p><a href="/practice" className="button-primary">Begin your learning journey <span aria-hidden="true">→</span></a><small>Always free. Built to help every learner grow.</small></div></section>
      </main>
      <Footer/>
    </div>
  );
}
