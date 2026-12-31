import { AdminAudit } from './pages/AdminAudit';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminFlags } from './pages/AdminFlags';
import { AdminMonitoring } from './pages/AdminMonitoring';
import { AdminReleases } from './pages/AdminReleases';
import { AdminUsers } from './pages/AdminUsers';
import { Guardian } from './pages/Guardian';
import { Home } from './pages/Home';
import { Reviewer } from './pages/Reviewer';
import { SignIn } from './pages/SignIn';
import { StudentPractice } from './pages/StudentPractice';
import { StudentProgress } from './pages/StudentProgress';
import { Link, navigate, usePath } from './router';
import { useSession, type Role } from './session';
import { Loading } from './ui';

interface NavItem {
  to: string;
  label: string;
  roles: Role[];
}

const NAV: NavItem[] = [
  { to: '/student', label: 'Practise', roles: ['student'] },
  { to: '/student/progress', label: 'My progress', roles: ['student'] },
  { to: '/guardian', label: 'Family area', roles: ['guardian'] },
  { to: '/reviewer', label: 'Review', roles: ['reviewer', 'admin'] },
  { to: '/admin', label: 'Admin', roles: ['admin'] },
  { to: '/admin/users', label: 'People', roles: ['admin'] },
  { to: '/admin/releases', label: 'Releases', roles: ['admin'] },
  { to: '/admin/flags', label: 'Switches', roles: ['admin'] },
  { to: '/admin/audit', label: 'Audit', roles: ['admin'] },
  { to: '/admin/monitoring', label: 'Monitoring', roles: ['admin'] },
];

function page(path: string): JSX.Element {
  switch (path) {
    case '/student':
      return <StudentPractice />;
    case '/student/progress':
      return <StudentProgress />;
    case '/guardian':
      return <Guardian />;
    case '/reviewer':
      return <Reviewer />;
    case '/admin':
      return <AdminDashboard />;
    case '/admin/users':
      return <AdminUsers />;
    case '/admin/releases':
      return <AdminReleases />;
    case '/admin/flags':
      return <AdminFlags />;
    case '/admin/audit':
      return <AdminAudit />;
    case '/admin/monitoring':
      return <AdminMonitoring />;
    default:
      return <Home />;
  }
}

export function App(): JSX.Element {
  const { user, ready, signOut } = useSession();
  const path = usePath();

  if (!ready) return <Loading what="your session" />;
  if (!user) return <SignIn />;

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <Link to="/" className="brand">
          MEDHORA
        </Link>
        <nav aria-label="Main">
          {NAV.filter((item) => item.roles.includes(user.role)).map((item) => (
            <Link key={item.to} to={item.to} className={path === item.to ? 'nav-link current' : 'nav-link'}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="who">
          <span className="pill">{user.role}</span>
          <span>{user.displayName}</span>
          <button
            type="button"
            className="button button-quiet"
            onClick={() => {
              void signOut().then(() => navigate('/sign-in'));
            }}
          >
            Sign out
          </button>
        </div>
      </header>
      <main id="main">{page(path)}</main>
      <footer className="footer">
        <p>
          MEDHORA demo build. Every account, question and answer in this app is made up for testing. No real
          child data is stored.
        </p>
      </footer>
    </div>
  );
}
