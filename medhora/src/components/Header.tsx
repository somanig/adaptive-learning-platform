import Logo from './Logo';

export default function Header() {
  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        background: 'rgba(11, 6, 24, 0.6)',
        borderBottom: '1px solid var(--color-border)',
      }}
    >
      <div
        className="container"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: 72,
        }}
      >
        <Logo size={34} />
        <nav style={{ display: 'flex', gap: 12, alignItems: 'center' }} aria-label="Primary">
          <a
            href="#features"
            style={{ color: 'var(--color-text-muted)', fontSize: 14, fontWeight: 500 }}
          >
            Features
          </a>
          <a
            href="#how"
            style={{ color: 'var(--color-text-muted)', fontSize: 14, fontWeight: 500 }}
          >
            How it works
          </a>
          <a
            href="/practice"
            style={{ color: 'var(--color-text-muted)', fontSize: 14, fontWeight: 500 }}
          >
            Practice
          </a>
          <a
            href="/practice"
            style={{
              padding: '10px 18px',
              borderRadius: 'var(--radius-sm)',
              background: 'linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%)',
              color: '#fff',
              fontSize: 14,
              fontWeight: 600,
              boxShadow: 'var(--shadow-soft)',
              transition: 'transform var(--transition)',
            }}
          >
            Sign in
          </a>
        </nav>
      </div>
    </header>
  );
}
