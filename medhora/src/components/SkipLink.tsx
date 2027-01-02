/**
 * WCAG 2.4.1: the workspace headers repeat on every screen, so a keyboard user
 * needs a way past them. The link is off screen until it takes focus.
 */
export default function SkipLink({ target }: { target: string }) {
  return <a className="skip-link" href={`#${target}`}>Skip to main content</a>;
}
