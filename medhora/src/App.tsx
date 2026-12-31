import { useEffect, useState } from 'react';
import LandingPage from './pages/LandingPage';
import PracticePage from './pages/PracticePage';

export default function App() {
  const [path, setPath] = useState<string>(window.location.pathname);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  if (path === '/practice') return <PracticePage />;
  return <LandingPage />;
}
