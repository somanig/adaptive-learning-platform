import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="site-footer nova-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <a href="/" aria-label="MEDHORA home"><Logo size={36}/></a>
          <p>Singapore MOE Primary Mathematics practice, designed to help understanding grow one step at a time.</p>
        </div>
        <div className="footer-column">
          <h3>Explore</h3>
          <a href="/#features">Features</a>
          <a href="/#how-it-works">How it works</a>
          <a href="/#results">Curriculum</a>
          <a href="/#faq">Questions</a>
        </div>
        <div className="footer-column">
          <h3>Levels</h3>
          <a href="/#levels">Primary 1 to 4</a>
          <a href="/#levels">Primary 5 and 6</a>
          <a href="/#levels">Standard and Foundation</a>
        </div>
        <div className="footer-column">
          <h3>Information</h3>
          <a href="/help">Help and FAQ</a>
          <a href="/privacy">Privacy notice</a>
          <a href="/terms">Terms of use</a>
          <a href="/#faq">Pilot information</a>
        </div>
        <div className="footer-column">
          <h3>Get started</h3>
          <a href="/practice">Create account</a>
          <a href="/practice">Sign in</a>
          <span>Free pilot access</span>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} MEDHORA</span>
          <span>Every subject. Every learner. Every step forward.</span>
        </div>
      </div>
    </footer>
  );
}
