import Header from '../components/Header';
import Footer from '../components/Footer';

const features = [
  {
    title: 'Built for Singapore maths',
    body: 'Aligned to the Singapore primary mathematics curriculum, from Primary 1 to Primary 6.',
  },
  {
    title: 'Adaptive practice',
    body: 'Questions adjust to each learner so practice stays challenging but never overwhelming.',
  },
  {
    title: 'Clear progress',
    body: 'Students and parents see strengths, gaps and next steps at a glance.',
  },
  {
    title: 'Safe for children',
    body: 'Readable type, calm colours and a distraction-free layout designed for young learners.',
  },
];

const steps = [
  { n: '01', title: 'Create a free account', body: 'Sign up as a student or link a parent account. No payment ever.' },
  { n: '02', title: 'Choose your level', body: 'Pick Primary 1 to 6 and your maths pathway where it applies.' },
  { n: '03', title: 'Practise and grow', body: 'Work through topics, earn feedback and track progress over time.' },
];

export default function LandingPage() {
  return (
    <>
      <Header />
      <main>
        {/* Hero */}
        <section style={{ padding: '96px 0 72px', position: 'relative', overflow: 'hidden' }}>
          <div className="container" style={{ textAlign: 'center' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 14px',
                borderRadius: 999,
                border: '1px solid var(--color-border)',
                background: 'rgba(124, 58, 237, 0.08)',
                color: 'var(--color-lavender)',
                fontSize: 13,
                fontWeight: 500,
                marginBottom: 28,
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: 'var(--color-violet-soft)',
                  boxShadow: '0 0 12px var(--color-violet-soft)',
                }}
              />
              Free for everyone, forever
            </div>
            <h1
              style={{
                fontSize: 'clamp(40px, 7vw, 76px)',
                lineHeight: 1.05,
                fontWeight: 800,
                margin: '0 0 20px',
                letterSpacing: '-0.02em',
              }}
            >
              Learn Smarter.{' '}
              <span
                style={{
                  background: 'linear-gradient(135deg, #c4b5fd 0%, #7c3aed 100%)',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                }}
              >
                Grow Further.
              </span>
            </h1>
            <p
              style={{
                fontSize: 'clamp(16px, 2vw, 20px)',
                color: 'var(--color-text-muted)',
                maxWidth: 640,
                margin: '0 auto 36px',
              }}
            >
              MEDHORA is a free AI-assisted maths learning platform for Singapore Primary 1 to 6.
              Practise with confidence, get clear feedback and grow at your own pace.
            </p>
            <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
              <a
                href="#get-started"
                style={{
                  padding: '14px 26px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%)',
                  color: '#fff',
                  fontSize: 16,
                  fontWeight: 600,
                  boxShadow: 'var(--shadow-soft)',
                  transition: 'transform var(--transition)',
                }}
              >
                Sign up free
              </a>
              <a
                href="#get-started"
                style={{
                  padding: '14px 26px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  background: 'rgba(255,255,255,0.04)',
                  color: 'var(--color-text)',
                  fontSize: 16,
                  fontWeight: 600,
                  transition: 'transform var(--transition)',
                }}
              >
                Sign in
              </a>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" style={{ padding: '40px 0 80px' }}>
          <div className="container">
            <h2 style={{ fontSize: 32, fontWeight: 700, margin: '0 0 12px', textAlign: 'center' }}>
              Why Medhora
            </h2>
            <p style={{ color: 'var(--color-text-muted)', textAlign: 'center', margin: '0 0 48px' }}>
              A calm, focused space to learn mathematics.
            </p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: 20,
              }}
            >
              {features.map((f) => (
                <article
                  key={f.title}
                  style={{
                    background: 'linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.01) 100%)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-lg)',
                    padding: 28,
                    boxShadow: 'var(--shadow-card)',
                    transition: 'transform var(--transition), border-color var(--transition)',
                  }}
                >
                  <h3 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 8px' }}>{f.title}</h3>
                  <p style={{ color: 'var(--color-text-muted)', fontSize: 14, margin: 0 }}>{f.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" style={{ padding: '40px 0 80px' }}>
          <div className="container">
            <h2 style={{ fontSize: 32, fontWeight: 700, margin: '0 0 48px', textAlign: 'center' }}>
              How it works
            </h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: 24,
              }}
            >
              {steps.map((s) => (
                <div
                  key={s.n}
                  style={{
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-lg)',
                    padding: 28,
                  }}
                >
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: 'var(--color-violet-soft)',
                      letterSpacing: '0.1em',
                      marginBottom: 12,
                    }}
                  >
                    {s.n}
                  </div>
                  <h3 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 8px' }}>{s.title}</h3>
                  <p style={{ color: 'var(--color-text-muted)', fontSize: 14, margin: 0 }}>{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Get started */}
        <section id="get-started" style={{ padding: '40px 0 96px' }}>
          <div className="container">
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(124,58,237,0.18) 0%, rgba(11,6,24,0.6) 100%)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-xl)',
                padding: '56px 32px',
                textAlign: 'center',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <h2 style={{ fontSize: 32, fontWeight: 700, margin: '0 0 12px' }}>Start learning today</h2>
              <p style={{ color: 'var(--color-text-muted)', margin: '0 0 28px', maxWidth: 520, marginLeft: 'auto', marginRight: 'auto' }}>
                Medhora is free for every learner. Sign-in is being connected in the next release;
                no account is required to explore this page.
              </p>
              <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="Sign-up opens soon"
                  style={{
                    padding: '14px 26px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%)',
                    color: '#fff',
                    fontSize: 16,
                    fontWeight: 600,
                    border: 'none',
                    cursor: 'not-allowed',
                    opacity: 0.7,
                  }}
                >
                  Sign up free
                </button>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="Sign-in opens soon"
                  style={{
                    padding: '14px 26px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--color-border)',
                    background: 'rgba(255,255,255,0.04)',
                    color: 'var(--color-text)',
                    fontSize: 16,
                    fontWeight: 600,
                    cursor: 'not-allowed',
                    opacity: 0.7,
                  }}
                >
                  Sign in
                </button>
              </div>
              <p style={{ color: 'var(--color-text-muted)', fontSize: 12, margin: '16px 0 0' }}>
                Authentication will be wired in the next phase. Medhora remains free for everyone.
              </p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
