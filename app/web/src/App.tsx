import { AdminAudit } from './pages/AdminAudit';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminFlags } from './pages/AdminFlags';
import { AdminMonitoring } from './pages/AdminMonitoring';
import { AdminReleases } from './pages/AdminReleases';
import { AdminUsers } from './pages/AdminUsers';
import { Chill } from './pages/Chill';
import { Donate } from './pages/Donate';
import { Guardian } from './pages/Guardian';
import { Home } from './pages/Home';
import { Lessons } from './pages/Lessons';
import { PetShop } from './pages/PetShop';
import { Profile } from './pages/Profile';
import { Reviewer } from './pages/Reviewer';
import { SignIn } from './pages/SignIn';
import { Stories } from './pages/Stories';
import { StudentPractice } from './pages/StudentPractice';
import { StudentProgress } from './pages/StudentProgress';
import { StudyCircle } from './pages/StudyCircle';
import { Teacher } from './pages/Teacher';
import { Updates } from './pages/Updates';
import { SubjectTabs, useFeatures } from './features';
import { Link, navigate, usePath } from './router';
import { useSession, type Role } from './session';
import { Loading } from './ui';

interface NavItem {
  to: string;
  label: string;
  roles: Role[];
  feature?: 'lessons' | 'stories' | 'chill' | 'petShop' | 'studyCircle' | 'donations' | 'teacherView';
  teacherOnly?: boolean;
}

const NAV: NavItem[] = [
  { to: '/student', label: 'Practise', roles: ['student'] },
  { to: '/student/progress', label: 'Progress', roles: ['student'] },
  { to: '/lessons', label: 'Videos', roles: ['student'], feature: 'lessons' },
  { to: '/stories', label: 'Stories', roles: ['student'], feature: 'stories' },
  { to: '/chill', label: 'Chill', roles: ['student'], feature: 'chill' },
  { to: '/pets', label: 'Pets', roles: ['student'], feature: 'petShop' },
  { to: '/circle', label: 'Circle', roles: ['student'], feature: 'studyCircle' },
  { to: '/guardian', label: 'Family', roles: ['guardian'] },
  { to: '/teacher', label: 'Teacher', roles: ['guardian', 'admin'], feature: 'teacherView', teacherOnly: true },
  { to: '/reviewer', label: 'Review', roles: ['reviewer', 'admin'] },
  { to: '/admin', label: 'Admin', roles: ['admin'] },
  { to: '/admin/users', label: 'People', roles: ['admin'] },
  { to: '/admin/releases', label: 'Releases', roles: ['admin'] },
  { to: '/admin/flags', label: 'Switches', roles: ['admin'] },
  { to: '/admin/audit', label: 'Audit', roles: ['admin'] },
  { to: '/admin/monitoring', label: 'Monitoring', roles: ['admin'] },
  { to: '/updates', label: 'Updates', roles: ['student', 'guardian', 'reviewer', 'admin'] },
  { to: '/donate', label: 'Donate', roles: ['student', 'guardian', 'reviewer', 'admin'], feature: 'donations' },
  { to: '/me', label: 'Me', roles: ['student', 'guardian', 'reviewer', 'admin'] },
];

function page(path: string): JSX.Element {
  switch (path) {
    case '/student':
      return <StudentPractice />;
    case '/student/progress':
      return <StudentProgress />;
    case '/lessons':
      return <Lessons />;
    case '/stories':
      return <Stories />;
    case '/chill':
      return <Chill />;
    case '/pets':
      return <PetShop />;
    case '/circle':
      return <StudyCircle />;
    case '/guardian':
      return <Guardian />;
    case '/teacher':
      return <Teacher />;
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
    case '/updates':
      return <Updates />;
    case '/donate':
      return <Donate />;
    case '/me':
      return <Profile />;
    default:
      return <Home />;
  }
}

export function App(): JSX.Element {
  const { user, ready, signOut } = useSession();
  const { features } = useFeatures();
  const path = usePath();

  if (!ready) return <Loading what="your session" />;
  if (!user) return <SignIn />;

  const visible = NAV.filter((item) => {
    if (!item.roles.includes(user.role)) return false;
    if (item.teacherOnly && features && !features.isTeacher) return false;
    if (item.feature && features && !features.flags[item.feature]) return false;
    return true;
  });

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
          {visible.map((item) => (
            <Link key={item.to} to={item.to} className={path === item.to ? 'nav-link current' : 'nav-link'}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="who">
          <span className="pill">{features?.isTeacher ? 'teacher' : user.role}</span>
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
        {user.role === 'student' ? <SubjectTabs compact /> : null}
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
