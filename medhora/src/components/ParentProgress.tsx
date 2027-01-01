import { useId, useState, type KeyboardEvent } from 'react';
import type { ChildLearningSummary } from '../lib/guardianApi';
import {
  EVIDENCE_LEGEND,
  formatActivityDate,
  formatActivityDateTime,
  formatPercent,
  nextPractice,
  statusDescription,
  statusLabel,
  strengths,
  subjectCards,
  subjectLabel,
  summaryNarrative,
  supportTopics,
  toEvidenceTopics,
  weeklyTrend,
  type EvidenceStatus,
} from '../lib/parentProgress';
import '../styles/parent-dashboard.css';

type Props = {
  summary: ChildLearningSummary;
  learnerName: string;
};

const TABS = [
  { id: 'progress', label: 'Progress' },
  { id: 'strengths', label: 'Strengths' },
  { id: 'revisit', label: 'Needs practice' },
  { id: 'weekly', label: 'Weekly activity' },
  { id: 'logins', label: 'Login history' },
] as const;

type TabId = typeof TABS[number]['id'];

function sevenDays(activityByDay: ChildLearningSummary['activityByDay']) {
  const counts = new Map((activityByDay ?? []).map((day) => [day.day, day.attempts] as const));
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - 6 + index);
    const key = date.toISOString().slice(0, 10);
    return {
      key,
      label: date.toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' }),
      attempts: counts.get(key) ?? 0,
    };
  });
}

function EvidenceBadge({ status }: { status: EvidenceStatus }) {
  return <span className={`parent-badge is-${status.replace('_', '-')}`}>{statusLabel(status)}</span>;
}

function TopicEvidenceCard({ topic }: { topic: ReturnType<typeof toEvidenceTopics>[number] }) {
  const days = topic.activeDays > 0
    ? ` over ${topic.activeDays} ${topic.activeDays === 1 ? 'day' : 'days'}`
    : '';
  return (
    <article className="parent-topic-card">
      <div className="parent-topic-top">
        <div>
          <p className="parent-topic-subject">{subjectLabel(topic.subject)} · {topic.strand}</p>
          <h5>{topic.topic}</h5>
        </div>
        <EvidenceBadge status={topic.status} />
      </div>
      <p className="parent-topic-meta">{topic.attempts} scored {topic.attempts === 1 ? 'attempt' : 'attempts'}{days}</p>
      <p className="parent-topic-accuracy">{formatPercent(topic.accuracy)}</p>
      <div
        className="parent-topic-bar"
        role="progressbar"
        aria-label={`${topic.topic} correct answers`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={topic.accuracy ?? 0}
      >
        <span style={{ width: `${topic.accuracy ?? 0}%` }} />
      </div>
      <p className="parent-topic-explain">{statusDescription(topic.status)}</p>
    </article>
  );
}

export default function ParentProgress({ summary, learnerName }: Props) {
  const baseId = useId().replace(/:/g, '');
  const [activeTab, setActiveTab] = useState<TabId>('progress');
  const topics = toEvidenceTopics(summary);
  const subjects = subjectCards(summary, topics);
  const trend = weeklyTrend(summary.weeklyActivity);
  const days = sevenDays(summary.activityByDay);
  const maxDayAttempts = Math.max(1, ...days.map((day) => day.attempts));
  const weeks = summary.weeklyActivity ?? [];
  const maxWeekAttempts = Math.max(1, ...weeks.map((week) => week.attempts));
  const suggestions = nextPractice(topics);
  const strongTopics = strengths(topics);
  const support = supportTopics(topics);
  const insufficient = topics.filter((topic) => topic.status === 'insufficient');
  const tabId = (id: TabId) => `${baseId}-${id}-tab`;
  const panelId = (id: TabId) => `${baseId}-${id}-panel`;

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    const next = TABS[nextIndex];
    if (!next) return;
    setActiveTab(next.id);
    document.getElementById(tabId(next.id))?.focus();
  }

  return (
    <section className="parent-progress" aria-label={`${learnerName} learning progress`}>
      <header className="parent-progress-hero">
        <div>
          <p className="eyebrow">LEARNING SNAPSHOT</p>
          <h3>Progress from saved practice</h3>
          <p className="parent-progress-narrative">{summaryNarrative(summary, topics)}</p>
          <div className="parent-hero-highlights">
            {strongTopics.length ? <span><strong>Clear evidence:</strong> {strongTopics.slice(0, 3).map((topic) => topic.topic).join(', ')}</span> : null}
            {support.length ? <span><strong>Needs support:</strong> {support.slice(0, 3).map((topic) => topic.topic).join(', ')}</span> : null}
            {!strongTopics.length && !support.length ? <span>No topic has enough evidence for a clear strength or support signal yet. This page will not guess.</span> : null}
          </div>
        </div>
        <span className="parent-progress-period">All-time activity · Topic evidence: last {summary.topicWindowDays ?? 30} days</span>
      </header>

      <div className="parent-metrics">
        <article><strong>{summary.attempts}</strong><span>Saved attempts</span></article>
        <article><strong>{summary.correct}</strong><span>Correct answers</span></article>
        <article><strong>{summary.topicsPractised}</strong><span>Topics practised</span></article>
        <article><strong>{summary.activityDaysLast7 ?? 0}</strong><span>Active days this week</span></article>
      </div>

      <div className="parent-tabs" role="tablist" aria-label={`${learnerName} learning sections`}>
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            id={tabId(tab.id)}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={panelId(tab.id)}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onKeyDown={(event) => onTabKeyDown(event, index)}
            onClick={() => setActiveTab(tab.id)}
          >{tab.label}</button>
        ))}
      </div>

      <section id={panelId('progress')} role="tabpanel" aria-labelledby={tabId('progress')} className="parent-panel" hidden={activeTab !== 'progress'}>
          <div className="parent-section-heading">
            <div><h4>Subject progress</h4><p>Saved practice grouped by subject, with topic evidence for the last 30 days.</p></div>
          </div>
          {subjects.length ? (
            <div className="parent-subject-grid">
              {subjects.map((subject, index) => (
                <article className={`parent-subject-card parent-subject-${index % 3}`} key={subject.subject}>
                  <div className="parent-subject-top">
                    <span className="parent-subject-dot" aria-hidden="true" />
                    <div><h5>{subject.label}</h5><p>{subject.topics} {subject.topics === 1 ? 'topic' : 'topics'} practised</p></div>
                  </div>
                  <p className="parent-subject-accuracy">{subject.accuracy === null ? 'Not enough evidence yet' : `${subject.accuracy}% recent accuracy`}</p>
                  <div className="parent-subject-counts">
                    <span><strong>{subject.demonstrated}</strong> clear</span>
                    <span><strong>{subject.building}</strong> building</span>
                    <span><strong>{subject.needsSupport}</strong> support</span>
                    <span><strong>{subject.insufficient}</strong> more evidence</span>
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="parent-empty">No scored subject activity in the last 30 days yet.</p>}

          <div className="parent-section-heading">
            <div><h4>Topic understanding evidence</h4><p>Each label describes the saved answers for that topic. It is not a fixed ability score.</p></div>
          </div>
          {topics.length ? (
            <div className="parent-topic-grid">
              {topics.map((topic) => <TopicEvidenceCard key={`${topic.subject}-${topic.topic}`} topic={topic} />)}
            </div>
          ) : <p className="parent-empty">No scored topic activity in the last 30 days yet.</p>}

          <div className="parent-two-column">
            <section className="parent-next" aria-label="What to practise next">
              <h4>What to practise next</h4>
              {suggestions.length ? (
                <ul>
                  {suggestions.map((suggestion) => (
                    <li key={`${suggestion.subject}-${suggestion.topic}`}>
                      <EvidenceBadge status={suggestion.status} />
                      <strong>{suggestion.topic}</strong>
                      <span>{suggestion.sentence}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="parent-empty">Once your child practises, a helpful next step will appear here.</p>}
            </section>

            <section className="parent-recent" aria-label="Recent learning activity">
              <h4>Recent learning activity</h4>
              {(summary.recentActivity ?? []).length ? (
                <ul>
                  {(summary.recentActivity ?? []).slice(0, 5).map((item) => (
                    <li key={item.attemptId}>
                      <span className={item.outcome === 'correct' ? 'parent-outcome is-correct' : item.outcome === 'incorrect' ? 'parent-outcome is-incorrect' : 'parent-outcome'} aria-hidden="true">
                        {item.outcome === 'correct' ? '✓' : item.outcome === 'incorrect' ? '↻' : '•'}
                      </span>
                      <span><strong>{item.topic}</strong><small>{subjectLabel(item.subject)} · {formatActivityDate(item.createdAt)}</small></span>
                      <em>{item.outcome === 'correct' ? 'Correct' : item.outcome === 'incorrect' ? 'Try again' : 'Skipped'}</em>
                    </li>
                  ))}
                </ul>
              ) : <p className="parent-empty">No saved practice activity yet.</p>}
            </section>
          </div>

          <div className="parent-legend" aria-label="Evidence labels explained">
            {EVIDENCE_LEGEND.map((item) => (
              <div key={item.status}><EvidenceBadge status={item.status} /><p>{item.description}</p></div>
            ))}
          </div>
      </section>

      <section id={panelId('strengths')} role="tabpanel" aria-labelledby={tabId('strengths')} className="parent-panel" hidden={activeTab !== 'strengths'}>
          <h4>Topics showing encouraging evidence</h4>
          <p className="parent-panel-description">{statusDescription('demonstrated')} This is evidence from recent practice, not a permanent label.</p>
          {strongTopics.length ? (
            <div className="parent-topic-grid">
              {strongTopics.map((topic) => <TopicEvidenceCard key={`${topic.subject}-${topic.topic}`} topic={topic} />)}
            </div>
          ) : <p className="parent-empty">There is not enough recent evidence to highlight a topic yet. More practice will make this view more useful.</p>}
      </section>

      <section id={panelId('revisit')} role="tabpanel" aria-labelledby={tabId('revisit')} className="parent-panel" hidden={activeTab !== 'revisit'}>
          <h4>Topics worth revisiting</h4>
          <p className="parent-panel-description">{statusDescription('needs_support')} A topic is not a fixed label; it changes as new answers are saved.</p>
          {support.length ? (
            <ul className="parent-support-list">
              {support.map((topic) => <li key={`${topic.subject}-${topic.topic}`}><EvidenceBadge status={topic.status} /><strong>{topic.topic}</strong><small>{topic.incorrect} incorrect · {topic.correct} correct</small></li>)}
            </ul>
          ) : <p className="parent-empty">No topic currently meets this revisit signal. Check again after more practice.</p>}

          <h4 className="parent-subheading">More evidence needed</h4>
          <p className="parent-panel-description">These topics have fewer than 3 scored answers in the last 30 days. We cannot say what is secure yet.</p>
          {insufficient.length ? (
            <ul className="parent-support-list">
              {insufficient.map((topic) => <li key={`${topic.subject}-${topic.topic}`}><EvidenceBadge status={topic.status} /><strong>{topic.topic}</strong><small>{topic.attempts} scored {topic.attempts === 1 ? 'attempt' : 'attempts'}</small></li>)}
            </ul>
          ) : <p className="parent-empty">Every practised topic has at least 3 scored answers.</p>}
      </section>

      <section id={panelId('weekly')} role="tabpanel" aria-labelledby={tabId('weekly')} className="parent-panel" hidden={activeTab !== 'weekly'}>
          <h4>Weekly learning report</h4>
          <p className="parent-panel-description">A four-week view of saved practice. It shows activity, not a score or a judgement.</p>
          <div className="parent-trend-card">
            <div><p className="eyebrow">WEEKLY TREND</p><h4>{trend.label}</h4><p>{trend.detail}</p></div>
            <strong>{trend.thisWeek}<small>attempts this week</small></strong>
          </div>
          <div className="parent-week-grid" aria-label="Attempts in each of the last four weeks">
            {weeks.map((week) => (
              <article key={week.start}>
                <div className="parent-week-track"><span style={{ height: week.attempts ? Math.max(10, week.attempts / maxWeekAttempts * 100) + '%' : '4px' }} /></div>
                <strong>{week.attempts}</strong>
                <small>{week.label}</small>
                <em>{week.activeDays} active {week.activeDays === 1 ? 'day' : 'days'}</em>
              </article>
            ))}
          </div>
          <h4 className="parent-subheading">Last 7 days</h4>
          <div className="parent-day-grid" aria-label="Attempts in the last seven days">
            {days.map((day) => (
              <article key={day.key} aria-label={`${day.label}: ${day.attempts} attempts`}>
                <div className="parent-day-track"><span style={{ height: day.attempts ? Math.max(10, day.attempts / maxDayAttempts * 100) + '%' : '4px' }} /></div>
                <strong>{day.attempts}</strong>
                <small>{day.label}</small>
              </article>
            ))}
          </div>
      </section>

      <section id={panelId('logins')} role="tabpanel" aria-labelledby={tabId('logins')} className="parent-panel" hidden={activeTab !== 'logins'}>
          <h4>Recent sign-in activity</h4>
          <p className="parent-panel-description">Times are recorded when the learner opens their signed-in MEDHORA workspace.</p>
          {(summary.loginHistory ?? []).length ? (
            <ul className="parent-login-list">
              {(summary.loginHistory ?? []).map((entry, index) => (
                <li key={`${entry}-${index}`}><span>Signed in</span><strong>{formatActivityDateTime(entry)}</strong></li>
              ))}
            </ul>
          ) : <p className="parent-empty">No sign-in activity has been recorded yet.</p>}
      </section>

      <p className="parent-note">These are records of saved practice, not a fixed ability score or a complete measure of understanding. Topic evidence uses scored answers from the last {summary.topicWindowDays ?? 30} days. Where evidence is insufficient, this page says so instead of guessing.</p>
    </section>
  );
}
