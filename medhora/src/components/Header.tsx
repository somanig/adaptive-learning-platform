import { useState } from 'react';
import Logo from './Logo';
import SkipLink from './SkipLink';

interface HeaderProps {
  menuOpen?: boolean;
  onMenuToggle?: () => void;
  onNavigate?: () => void;
}

export default function Header({ menuOpen: controlledOpen, onMenuToggle, onNavigate }: HeaderProps) {
  const [localOpen, setLocalOpen] = useState(false);
  const menuOpen = controlledOpen ?? localOpen;
  const toggle = onMenuToggle ?? (() => setLocalOpen((open) => !open));
  const close = onNavigate ?? (() => setLocalOpen(false));
  return (
    <header className="site-header nova-header">
      <SkipLink target="landing-main" />
      <div className="container header-inner">
        <a className="header-brand" href="/" aria-label="MEDHORA home"><Logo size={38}/></a>
        <nav id="primary-navigation" className={`header-nav ${menuOpen ? 'nav-open' : ''}`} aria-label="Main navigation">
          <a href="#features" onClick={close}>Features</a>
          <a href="#how-it-works" onClick={close}>How it works</a>
          <a href="#results" onClick={close}>Results</a>
          <a href="#faq" onClick={close}>FAQ</a>
          <div className="mobile-nav-actions">
            <a className="nav-signin" href="/practice" onClick={close}>Sign in</a>
            <a className="nav-cta" href="/practice" onClick={close}>Create account</a>
          </div>
        </nav>
        <div className="header-actions">
          <a className="nav-signin" href="/practice">Sign in</a>
          <a className="nav-cta" href="/practice">Create account <span aria-hidden="true">↗</span></a>
        </div>
        <button type="button" className="menu-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} aria-controls="primary-navigation" onClick={toggle}><span/><span/><span/></button>
      </div>
    </header>
  );
}
