import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand"><Logo size={34}/><p>An adaptive learning journey for every student, across subjects and school stages.</p></div>
        <div className="footer-links"><a href="#subjects">Subjects</a><a href="#how-it-works">How it works</a><a href="#faq">FAQ</a><a href="/practice">Sign in</a></div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} MEDHORA</span><span>Always free. Always learning.</span></div>
      </div>
    </footer>
  );
}
