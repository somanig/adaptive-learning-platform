import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle, signOutMedhora } from '../lib/firebase';
import { medhoraRequest } from '../lib/api';
import { accountFirstName } from '../lib/useAdminRedirect';
import TeacherStudyCircles from '../components/TeacherStudyCircles';
import '../styles/teacher-workspace.css';

type Identity = { uid: string; role: string };
type TeacherProfile = { persona: string; fullName: string } | null;

const workspaceAreas = [
  { title: 'Classes', copy: 'Create a class, share a join code and see the roster.', mark: '01' },
  { title: 'Assignments', copy: 'Set a released topic for a class or chosen students.', mark: '02' },
  { title: 'Class reports', copy: 'See who started, who needs help and what to practise next.', mark: '03' },
  { title: 'Messages', copy: 'Answer a student question inside the class link.', mark: '04' },
] as const;

export default function TeacherPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [profile, setProfile] = useState<TeacherProfile>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    getFirebaseAuth().then((auth) => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, (next) => {
        setUser(next);
        setAuthReady(true);
        if (!next) {
          setIdentity(null);
          setProfile(null);
        }
      });
    }).catch((cause: unknown) => {
      if (active) {
        setError(cause instanceof Error ? cause.message : 'Sign-in is unavailable.');
        setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    setError('');
    medhoraRequest<Identity>(user, '/api/me')
      .then(async (me) => {
        if (!active) return;
        setIdentity(me);
        if (me.role !== 'teacher') {
          setError('Teacher access required.');
          return;
        }
        try {
          const result = await medhoraRequest<{ profile: TeacherProfile }>(user, '/api/me/profile');
          if (active) setProfile(result.profile);
        } catch {
          if (active) setProfile(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load the teacher workspace.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  async function signIn() {
    try {
      const auth = await getFirebaseAuth();
      await signInWithGoogle(auth);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Google sign-in failed.');
    }
  }

  async function signOut() {
    if (!user) return;
    try {
      const auth = await getFirebaseAuth();
      await signOutMedhora(auth);
      setIdentity(null);
      setProfile(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign-out failed.');
    }
  }

  if (!authReady) {
    return <main className="teacher-shell"><p className="teacher-status" role="status">Checking secure access…</p></main>;
  }

  if (!user) {
    return (
      <main className="teacher-shell teacher-gate">
        <section className="teacher-gate-card">
          <p className="eyebrow">TEACHER WORKSPACE</p>
          <h1>MEDHORA for teachers</h1>
          <p>Sign in with an approved teacher account to open your workspace.</p>
          <button className="button-primary" onClick={signIn}>Continue with Google</button>
          {error && <p className="teacher-error" role="alert">{error}</p>}
        </section>
      </main>
    );
  }

  if (identity && identity.role !== 'teacher') {
    return (
      <main className="teacher-shell teacher-gate">
        <section className="teacher-gate-card">
          <p className="eyebrow">TEACHER ACCESS</p>
          <h1>Teacher access only</h1>
          <p>An administrator must approve this account for the teacher role. Your student or parent workspace is still available from the home page.</p>
          <div className="teacher-gate-actions">
            <a className="button-secondary" href="/">Go to home</a>
            <button className="admin-text-button" onClick={signOut}>Sign out</button>
          </div>
          {error && <p className="teacher-error" role="alert">{error}</p>}
        </section>
      </main>
    );
  }

  if (loading && !identity) {
    return <main className="teacher-shell"><p className="teacher-status" role="status">Opening your teacher workspace…</p></main>;
  }

  if (!identity) {
    return (
      <main className="teacher-shell teacher-gate">
        <section className="teacher-gate-card">
          <p className="eyebrow">TEACHER ACCESS</p>
          <h1>Teacher access unavailable</h1>
          <p>We could not confirm teacher access for this account. Try again, or ask an administrator to check the teacher approval.</p>
          <div className="teacher-gate-actions">
            <a className="button-secondary" href="/">Go to home</a>
            <button className="admin-text-button" onClick={signOut}>Sign out</button>
          </div>
          {error && <p className="teacher-error" role="alert">{error}</p>}
        </section>
      </main>
    );
  }

  const displayName = profile?.fullName?.trim() || user.displayName || user.email || 'Teacher';
  const firstName = accountFirstName(user) || displayName;

  return (
    <main className="teacher-shell">
      <header className="teacher-header">
        <a href="/teacher" className="teacher-brand">MEDHORA <span>TEACHER</span></a>
        <div className="teacher-account">
          <a href="/">Home</a>
          <span>{firstName}</span>
          <button onClick={signOut}>Sign out</button>
        </div>
      </header>

      <section className="teacher-hero">
        <div className="teacher-hero-copy">
          <p className="eyebrow">YOUR TEACHING SPACE</p>
          <h1>Teacher workspace</h1>
          <p>Welcome, {firstName}. Your account is approved for the teacher role. This is the shell for classes, assignments and class-level progress.</p>
          <span className="teacher-approved"><span aria-hidden="true">✓</span> Approved by an administrator</span>
        </div>
        <div className="teacher-hero-art" aria-hidden="true">
          <span className="teacher-art-mark">∑</span>
          <span className="teacher-art-line" />
          <span className="teacher-art-dot teacher-dot-one" />
          <span className="teacher-art-dot teacher-dot-two" />
          <span className="teacher-art-dot teacher-dot-three" />
        </div>
      </section>

      <section className="teacher-section" aria-labelledby="teacher-areas-title">
        <div className="teacher-section-heading">
          <div>
            <p className="eyebrow">THE WORKSPACE</p>
            <h2 id="teacher-areas-title">What you can do here</h2>
          </div>
          <span className="teacher-status-pill">Shell ready</span>
        </div>
        <div className="teacher-area-grid">
          {workspaceAreas.map((area) => (
            <article key={area.title} className="teacher-area-card">
              <span className="teacher-area-mark" aria-hidden="true">{area.mark}</span>
              <h3>{area.title}</h3>
              <p>{area.copy}</p>
              <span className="teacher-area-status">Ready for the next step</span>
            </article>
          ))}
        </div>
      </section>

      <TeacherStudyCircles user={user} />

      <section className="teacher-section teacher-next" aria-labelledby="teacher-next-title">
        <div>
          <p className="eyebrow">START HERE</p>
          <h2 id="teacher-next-title">Your first class will appear here</h2>
          <p>No classes are connected yet. When class setup is added, you will create a class, share its join code and see the student roster in this workspace.</p>
        </div>
        <div className="teacher-empty-panel" role="status">
          <span aria-hidden="true">✦</span>
          <strong>No classes yet</strong>
          <small>Your approved teacher account is ready.</small>
        </div>
      </section>

      <footer className="teacher-footer">
        <span>MEDHORA teacher workspace</span>
        <span>Student learning stays private and linked to the right class.</span>
      </footer>
    </main>
  );
}
