import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle, signOutMedhora } from '../lib/firebase';
import { medhoraRequest } from '../lib/api';
import ReviewReleasePanel, { type TopicSummary } from '../components/ReviewReleasePanel';
import ReviewerQueuePanel from '../components/ReviewerQueuePanel';
import ReviewerReportsPanel from '../components/ReviewerReportsPanel';
import ReviewerSamplesPanel from '../components/ReviewerSamplesPanel';
import DoubtsInbox from '../components/DoubtsInbox';
import { accountFirstName } from '../lib/useAdminRedirect';
import SkipLink from '../components/SkipLink';

type Identity = { uid: string; role: string };

export default function ReviewerPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [topicId, setTopicId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    getFirebaseAuth().then((auth) => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, (next) => { setUser(next); setAuthReady(true); });
    }).catch((cause: unknown) => {
      if (active) { setError(cause instanceof Error ? cause.message : 'Sign-in is unavailable.'); setAuthReady(true); }
    });
    return () => { active = false; unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!user) { setIdentity(null); setTopics([]); return; }
    let active = true;
    setLoading(true);
    medhoraRequest<Identity>(user, '/api/me')
      .then(async (me) => {
        if (!active) return;
        if (me.role !== 'reviewer' && me.role !== 'admin') {
          setIdentity(me); setError('Reviewer access required.');
          return;
        }
        setIdentity(me);
        const gates = await medhoraRequest<{ topics: TopicSummary[] }>(user, '/api/release-gates');
        if (!active) return;
        setTopics(gates.topics);
        setTopicId((current) => current || gates.topics[0]?.id || '');
        setError('');
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load the reviewer workspace.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user]);

  async function reloadTopics() {
    if (!user) return;
    const gates = await medhoraRequest<{ topics: TopicSummary[] }>(user, '/api/release-gates');
    setTopics(gates.topics);
  }

  async function signIn() {
    try { const auth = await getFirebaseAuth(); await signInWithGoogle(auth); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Google sign-in failed.'); }
  }
  async function signOut() {
    if (!user) return;
    try { const auth = await getFirebaseAuth(); await signOutMedhora(auth); setIdentity(null); setTopics([]); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign-out failed.'); }
  }

  if (!authReady) return <main className="admin-shell"><p role="status">Checking secure access…</p></main>;
  if (!user) return <main className="admin-shell"><section className="admin-panel admin-auth"><h1>MEDHORA content review</h1><p>Sign in with an enabled reviewer or administrator account to continue.</p><button className="button-primary" onClick={signIn}>Continue with Google</button>{error && <p role="alert">{error}</p>}</section></main>;
  const role = identity?.role;
  if (identity && role !== 'reviewer' && role !== 'admin') return <main className="admin-shell"><section className="admin-panel admin-auth"><h1>Reviewer access only</h1><p>This account does not have the reviewer or administrator role. The review and release tools are not available.</p><button className="admin-text-button" onClick={signOut}>Sign out</button></section></main>;

  return <div className="admin-shell">
    <SkipLink target="admin-main" />
    <header className="admin-header">
      <a href="/" className="admin-brand">MEDHORA <span>REVIEW</span></a>
      <div><a className="admin-text-button" href="/help?workspace=reviewer">Help</a>{role === 'admin' && <a className="admin-text-button" href="/admin">Admin dashboard</a>}{role === 'admin' && <a className="admin-text-button" href="/?view=parent">Parent view</a>}<span>{accountFirstName(user)}</span><button className="admin-text-button" onClick={signOut}>Sign out</button></div>
    </header>
    <main id="admin-main" tabIndex={-1}>
    <div className="admin-heading"><div><p className="eyebrow">CONTENT REVIEW</p><h1>Review and release workspace</h1><p>Content sign-off, release gate, reviewer queue and review decisions for the pilot question bank.</p></div></div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {loading && <p className="admin-muted">Loading…</p>}
    {identity && (role === 'reviewer' || role === 'admin') && <>
      <section className="admin-panel" style={{ marginBottom: 16 }}>
        <label className="admin-topic-field">Topic <select value={topicId} onChange={(event) => setTopicId(event.target.value)}>
          {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title} · {topic.released ? 'Released' : 'Not released'} · {topic.questionCount} questions</option>)}
        </select></label>
        {!topics.length && !loading && <p className="admin-muted">No pilot topics found in the shared database.</p>}
      </section>
      {topicId && <ReviewReleasePanel user={user} topicId={topicId} role={role} topics={topics} onReloadTopics={reloadTopics} />}
      {topicId && <ReviewerQueuePanel user={user} topicId={topicId} role={role} />}
      <DoubtsInbox user={user} />
      <ReviewerReportsPanel user={user} />
      <ReviewerSamplesPanel user={user} />
    </>}
    </main>
  </div>;
}
