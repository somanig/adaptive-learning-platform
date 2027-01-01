import { useFeatures } from '../features';
import { Link } from '../router';
import { useSession } from '../session';
import { Card } from '../ui';

export function Home(): JSX.Element {
  const { user } = useSession();
  const { features } = useFeatures();
  if (!user) return <Card>Please sign in.</Card>;

  const upcoming = features?.updates.filter((entry) => entry.kind === 'upcoming').slice(0, 2) ?? [];

  return (
    <>
      <h1>Hello, {user.displayName}</h1>

      {upcoming.length > 0 ? (
        <Card title="Coming up" subtitle="Dates and events that are still ahead.">
          <ul className="list">
            {upcoming.map((entry) => (
              <li key={entry.id}>
                <strong>{entry.title}</strong>
                <p className="muted">{entry.body}</p>
              </li>
            ))}
          </ul>
          <Link to="/updates" className="button button-quiet">
            All updates
          </Link>
        </Card>
      ) : null}

      {user.role === 'student' ? (
        <Card title="Your practice" subtitle="Pick a subject in the bar above, then pick how you want to practise.">
          <div className="row">
            <Link to="/student" className="button">
              Start practising
            </Link>
            <Link to="/student/progress" className="button button-quiet">
              My progress
            </Link>
            <Link to="/lessons" className="button button-quiet">
              Videos
            </Link>
          </div>
          <p className="muted">
            A grown-up needs to link your account and say yes before questions appear.
          </p>
        </Card>
      ) : null}

      {user.role === 'student' ? (
        <Card title="Between questions" subtitle="Short breaks, stories and a pet to look after.">
          <div className="row">
            <Link to="/chill" className="button button-quiet">
              Chill corner
            </Link>
            <Link to="/stories" className="button button-quiet">
              Stories
            </Link>
            <Link to="/pets" className="button button-quiet">
              Pet shop
            </Link>
            <Link to="/circle" className="button button-quiet">
              Study circle
            </Link>
          </div>
        </Card>
      ) : null}

      {user.role === 'guardian' ? (
        <Card title="Family area" subtitle="Link your child, give permission, and look after their data.">
          <div className="row">
            <Link to="/guardian" className="button">
              Open the family area
            </Link>
            {features?.isTeacher ? (
              <Link to="/teacher" className="button button-quiet">
                Teacher view
              </Link>
            ) : null}
          </div>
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

      <Card title="Your details" subtitle="Change your name, level, passcode, or how you see the app.">
        <Link to="/me" className="button button-quiet">
          Open my details
        </Link>
      </Card>
    </>
  );
}
