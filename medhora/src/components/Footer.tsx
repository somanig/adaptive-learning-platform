import Logo from './Logo';

export default function Footer() {
  return (
    <footer
      style={{
        borderTop: '1px solid var(--color-border)',
        padding: '40px 0 32px',
        marginTop: 80,
      }}
    >
      <div className="container" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <Logo size={28} />
          <p style={{ color: 'var(--color-text-muted)', fontSize: 13, margin: 0 }}>
            Learn Smarter. Grow Further.
          </p>
        </div>
        <p
          style={{
            color: 'var(--color-text-muted)',
            fontSize: 13,
            margin: 0,
            maxWidth: 640,
          }}
        >
          Medhora is completely free for everyone — students, parents and teachers. There are no
          subscriptions, paywalls, trials or paid tiers.
        </p>
        <p style={{ color: 'var(--color-text-muted)', fontSize: 12, margin: 0, opacity: 0.7 }}>
          © {new Date().getFullYear()} Medhora. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
