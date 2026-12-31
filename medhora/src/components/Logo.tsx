import type { CSSProperties } from 'react';

interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export default function Logo({ size = 40, showWordmark = true, className }: LogoProps) {
  const style: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 12 };
  return (
    <span className={className} style={style} aria-label="MEDHORA">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="medhora-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#c4b5fd" />
            <stop offset="100%" stopColor="#7c3aed" />
          </linearGradient>
          <radialGradient id="medhora-glow" cx="50%" cy="30%" r="60%">
            <stop offset="0%" stopColor="#ddd6fe" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#7c3aed" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="22" stroke="url(#medhora-grad)" strokeWidth="1.4" opacity="0.45" />
        <circle cx="24" cy="24" r="18" fill="url(#medhora-glow)" opacity="0.35" />
        <path
          d="M11 34 L19 13 L24 21 L29 13 L37 34"
          stroke="url(#medhora-grad)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="24" cy="10" r="3.2" fill="#f5f3ff" />
        <circle cx="24" cy="10" r="1.6" fill="#7c3aed" />
      </svg>
      {showWordmark && (
        <span
          style={{
            fontWeight: 800,
            letterSpacing: '0.08em',
            fontSize: size * 0.55,
            background: 'linear-gradient(135deg, #ffffff 0%, #c4b5fd 100%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
          }}
        >
          MEDHORA
        </span>
      )}
    </span>
  );
}
