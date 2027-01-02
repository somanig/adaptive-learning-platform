import { useMemo, useState } from 'react';
import TutorialPlayer from './TutorialPlayer';
import {
  tutorialDurationLabel,
  tutorialLevels,
  tutorialPathway,
  tutorialsFor,
  type Tutorial,
} from '../lib/tutorials';
import '../styles/tutorials.css';

type TutorialLibraryProps = {
  level: number;
  pathway: 'standard' | 'foundation' | null;
};

function levelName(level: number): string {
  return `Primary ${level}`;
}

export default function TutorialLibrary({ level, pathway }: TutorialLibraryProps) {
  const levels = tutorialLevels();
  const startingLevel = levels.includes(level) ? level : levels[0] ?? 1;
  const [selectedLevel, setSelectedLevel] = useState<number>(startingLevel);
  const [openId, setOpenId] = useState<string>('');

  const list = useMemo<Tutorial[]>(
    () => tutorialsFor(selectedLevel, pathway),
    [selectedLevel, pathway],
  );

  return (
    <section className="tutorial-library" aria-label="Short animated tutorials">
      <div className="mh-page-heading">
        <p className="mh-eyebrow">WATCH &amp; LEARN</p>
        <h1>Short tutorials</h1>
        <p>One short animation for each starting topic. Watch it in small steps, or read the words instead.</p>
      </div>

      <div className="tutorial-filter">
        <label htmlFor="tutorial-level">Show tutorials for</label>
        <select
          id="tutorial-level"
          value={selectedLevel}
          onChange={(event) => {
            setSelectedLevel(Number(event.target.value));
            setOpenId('');
          }}
        >
          {levels.map((entry) => (
            <option key={entry} value={entry}>{levelName(entry)}</option>
          ))}
        </select>
        <span className="tutorial-filter-note">
          {levelName(selectedLevel)} · {tutorialPathway(selectedLevel, pathway)}
        </span>
      </div>

      {list.length === 0 ? (
        <p className="tutorial-empty">
          There is no short tutorial for this level yet. The topic videos on the Practice page are ready to watch.
        </p>
      ) : (
        <ul className="tutorial-list">
          {list.map((tutorial) => (
            <li key={tutorial.id} className="tutorial-card">
              <p className="tutorial-eyebrow">{tutorial.topic} · {tutorialDurationLabel(tutorial)}</p>
              <h2>{tutorial.title}</h2>
              <p>{tutorial.goal}</p>
              <button
                className="mh-outline-button"
                type="button"
                aria-expanded={openId === tutorial.id}
                onClick={() => setOpenId(openId === tutorial.id ? '' : tutorial.id)}
              >
                {openId === tutorial.id ? 'Hide tutorial' : 'Watch tutorial'}
              </button>
              {openId === tutorial.id && <TutorialPlayer tutorial={tutorial} />}
            </li>
          ))}
        </ul>
      )}

      <p className="mh-source-note">
        These short animations are drawn by Medhora itself, so no video file is stored in the app. Longer lesson
        videos from other teachers are listed under each topic on the Practice page.
      </p>
    </section>
  );
}
