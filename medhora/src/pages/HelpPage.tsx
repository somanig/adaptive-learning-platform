import HelpContent from '../components/HelpContent';
import LegalLinks from '../components/LegalLinks';
import { WORKSPACES, type Workspace } from '../lib/helpApi';

type Props = {
  /** `/help`, `/help/faq` or `/help/support`. */
  path: string;
  /** The query string, which may name the workspace. */
  search: string;
};

function readWorkspace(search: string): Workspace {
  const named = new URLSearchParams(search).get('workspace');
  if (named && (WORKSPACES as readonly string[]).includes(named)) return named as Workspace;
  return 'student';
}

export default function HelpPage({ path, search }: Props) {
  const workspace = readWorkspace(search);
  const section = path === '/help/faq' ? 'faq' : path === '/help/support' ? 'support' : undefined;
  return (
    <main className="help-page" aria-label="Help, FAQ and support">
      <div className="container help-page-inner">
        <p className="eyebrow">MEDHORA HELP</p>
        <h1>Help, questions and support</h1>
        <p className="help-page-lead">
          Short answers for learners, parents, reviewers and administrators.
        </p>
        <nav className="help-jump" aria-label="Help sections">
          <a href="#help-ask">Ask for help</a>
          <a href="#help-faq">Common questions</a>
          <a href="#help-support">Support</a>
        </nav>
        <HelpContent workspace={workspace} section={section} />
        <hr className="help-rule" />
        <LegalLinks lead="Read the" />
        <p className="help-back"><a href="/">Back to MEDHORA</a></p>
      </div>
    </main>
  );
}
