import { useEffect, useState } from 'react';
import LandingPage from './pages/LandingPage';
import RouteAnnouncer from './components/RouteAnnouncer';
import PracticePage from './pages/PracticePage';
import ProgressPage from './pages/ProgressPage';
import AdminPage from './pages/AdminPage';
import AccountsPage from './pages/AccountsPage';
import AuditPage from './pages/AuditPage';
import ReviewerPage from './pages/ReviewerPage';
import TeacherPage from './pages/TeacherPage';
import NextStepsPage from './pages/NextStepsPage';
import StartingCheckPage from './pages/StartingCheckPage';
import LegalPage from './pages/LegalPage';
import HelpPage from './pages/HelpPage';
import { LEGAL_DOCUMENTS } from './content/legal.generated';
import DonatePage from './pages/DonatePage';
import AdminDonationsPage from './pages/AdminDonationsPage';
import { shouldSendAdminHome, useAdminRedirect } from './lib/useAdminRedirect';

export default function App() {
  const [path, setPath] = useState<string>(window.location.pathname);
  const [search, setSearch] = useState<string>(window.location.search);
  useAdminRedirect(shouldSendAdminHome(path, search));

  useEffect(() => {
    const onPop = () => { setPath(window.location.pathname); setSearch(window.location.search); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  return (
    <>
      <RouteAnnouncer path={path} />
      <Screen path={path} search={search} />
    </>
  );
}

function Screen({ path, search }: { path: string; search: string }) {
  if (path === '/privacy') return <LegalPage document={LEGAL_DOCUMENTS.privacy} />;
  if (path === '/terms') return <LegalPage document={LEGAL_DOCUMENTS.terms} />;
  if (path === '/help' || path.startsWith('/help/')) return <HelpPage path={path} search={search} />;
  if (path === '/practice') return <PracticePage />;
  if (path === '/progress') return <ProgressPage />;
  if (path === '/donate') return <DonatePage />;
  if (path === '/admin/accounts') return <AccountsPage />;
  if (path === '/admin/audit') return <AuditPage />;
  if (path === '/admin/donations') return <AdminDonationsPage />;
  if (path === '/admin' || path.startsWith('/admin/')) return <AdminPage />;
  if (path === '/reviewer' || path.startsWith('/reviewer/')) return <ReviewerPage />;
  if (path === '/teacher' || path.startsWith('/teacher/')) return <TeacherPage />;
  if (path === '/next-steps') return <NextStepsPage />;
  if (path === '/starting-check') return <StartingCheckPage />;
  return <LandingPage />;
}
