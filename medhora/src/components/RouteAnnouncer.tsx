import { useEffect, useRef, useState } from 'react';
import { screenName, screenTitle } from '../lib/screenTitles';

/**
 * A single-page app changes the screen without a page load, so nothing tells a
 * screen reader user that the content changed: the title stays the same and
 * focus stays on the link that was followed. This sets the title, announces the
 * new screen in a polite live region and puts focus on the new main landmark.
 */
export default function RouteAnnouncer({ path }: { path: string }) {
  const [message, setMessage] = useState('');
  const firstRender = useRef(true);

  useEffect(() => {
    document.title = screenTitle(path);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setMessage(`${screenName(path)} opened`);
    document.querySelector<HTMLElement>('main')?.focus();
  }, [path]);

  return <p className="sr-only" aria-live="polite">{message}</p>;
}
