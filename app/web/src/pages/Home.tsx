import { Link } from '../router';
import { useSession } from '../session';
import { Card } from '../ui';

export function Home(): JSX.Element {
  const { user } = useSession();
  if (!user) return <Card>Please sign in.</Card>;

  return (
    <>
      <h1>Hello, {user.displayName}</h1>
      {user.role === 'student' ? (
        <Card title="Your maths" subtitle="Practise at your own level, then check what you know.">
          <div className="row">
            <Link to="/student" className="button">
              Start practising
            </Link>
            <Link to="/student/progress" className="button button-quiet">
              See my progress
            </Link>
          </div>
          <p className="muted">
            A grown-up needs to link your account and say yes before questions appear.
          </p>
        </Card>
      ) : null}

      {user.role === 'guardian' ? (
        <Card title="Family area" subtitle="Link your child, give permission, and look after their data.">
          <Link to="/guardian" className="button">
            Open the family area
          </Link>
        </Card>
      ) : null}

      {(user.role === 'reviewer' || user.role === 'admin') && (
        <Card title="Content review" subtitle="Nothing reaches a child until a reviewer has signed it off and it is released.">
          <Link to="/reviewer" className="button">
            Open the review queue
          </Link>
        </Card>
      )}

      {user.role === 'admin' ? (
        <Card title="Administration" subtitle="People, releases, switches, audit and monitoring.">
          <div className="row">
            <Link to="/admin" className="button">
              Dashboard
            </Link>
            <Link to="/admin/users" className="button button-quiet">
              People
            </Link>
            <Link to="/admin/releases" className="button button-quiet">
              Releases
            </Link>
            <Link to="/admin/flags" className="button button-quiet">
              Switches
            </Link>
          </div>
        </Card>
      ) : null}
    </>
  );
}
