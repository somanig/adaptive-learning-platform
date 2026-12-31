import type { CSSProperties } from 'react';

interface LogoProps { size?: number; showWordmark?: boolean; className?: string; }

export default function Logo({ size = 40, showWordmark = true, className }: LogoProps) {
  const style: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 10 };
  return <span className={`medhora-logo ${className ?? ''}`} style={style} aria-label="MEDHORA">
    <span className="medhora-logo-mark" style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size * .58} height={size * .58} viewBox="0 0 24 24" fill="none"><path d="M12 2.5 14.8 9.2 21.5 12l-6.7 2.8L12 21.5l-2.8-6.7L2.5 12l6.7-2.8L12 2.5Z" fill="currentColor"/></svg>
    </span>
    {showWordmark && <span className="medhora-wordmark">MEDHORA</span>}
  </span>;
}
