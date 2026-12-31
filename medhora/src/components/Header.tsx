import { useState } from 'react';
import Logo from './Logo';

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
    <header className="site-header">
      <div className="container header-inner">
        <a className="header-brand" href="/" aria-label="MEDHORA home"><Logo size={36}/></a>
        <nav className={`header-nav ${menuOpen ? 'nav-open' : ''}`} aria-label="Main navigation">
          <a href="#subjects" onClick={close}>Subjects</a><a href="#how-it-works" onClick={close}>How it works</a><a href="#features" onClick={close}>Why MEDHORA</a><a href="#faq" onClick={close}>FAQ</a>
          <div className="mobile-nav-actions"><a className="nav-signin" href="/practice">Sign in</a><a className="nav-cta" href="/practice">Start learning</a></div>
        </nav>
        <div className="header-actions"><a className="nav-signin" href="/practice">Sign in</a><a className="nav-cta" href="/practice">Start learning</a></div>
        <button type="button" className="menu-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={toggle}><span/><span/><span/></button>
      </div>
    </header>
  );
}
