import { useEffect, useMemo, useState } from 'react';
import p1 from '../../data/curriculum-p1.json';
import p2 from '../../data/curriculum-p2.json';
import p3 from '../../data/curriculum-p3.json';
import p4 from '../../data/curriculum-p4.json';
import p5s from '../../data/curriculum-p5-standard.json';
import p5f from '../../data/curriculum-p5-foundation.json';
import p6 from '../../data/curriculum-p6.json';

const curriculum = [...p1, ...p2, ...p3, ...p4, ...p5s, ...p5f, ...p6];

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

type CurriculumRow = {
  id?: string;
  subject: string;
  level: number;
  pathway: string;
  content_strand: string;
  sub_strand: string | null;
  topic: string;
  objective_code: string;
  objective_text: string;
};

type Question = {
  text: string;
  format: 'numeric' | 'multiple_choice';
  answer: string;
  steps: string[];
  difficulty: string;
  misconceptionTag: string;
  choices?: string[];
};

const rows = curriculum as CurriculumRow[];

export default function PracticePage() {
  const [uid, setUid] = useState<string>(() => localStorage.getItem('medhora_dev_uid') ?? '');
  const [level, setLevel] = useState<number>(1);
  const [curriculumId, setCurriculumId] = useState<string>('');
  const [question, setQuestion] = useState<Question | null>(null);
  const [attemptId, setAttemptId] = useState<string>('');
  const [curriculumTitle, setCurriculumTitle] = useState<string>('');
  const [answer, setAnswer] = useState<string>('');
  const [result, setResult] = useState<{ outcome: string; correctAnswer: string; steps: string[] } | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const topics = useMemo(
    () => rows.filter((r) => r.level === level),
    [level],
  );

  useEffect(() => {
    if (topics.length > 0) {
      const first = topics[0];
      if (!first) return;
      // ids are not in json; build a stable key from objective_code
      setCurriculumId(first.objective_code);
    }
  }, [topics]);

  // Map objective_code to a curriculum id is not available client-side; the worker looks up by id.
  // The curriculum table id equals subject-level-pathway-objective_code, matching the loader.
  function curriculumRowId(row: CurriculumRow): string {
    return `${row.subject}-${row.level}-${row.pathway}-${row.objective_code}`;
  }

  async function loadNext() {
    if (!uid.trim()) {
      setError('Sign in is required. Practice opens after sign-in is connected.');
      return;
    }
    const row = rows.find((r) => r.objective_code === curriculumId && r.level === level);
    if (!row) {
      setError('Choose a topic first.');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    setAnswer('');
    try {
      const id = curriculumRowId(row);
      const res = await fetch(`${API_BASE}/api/practice/next?curriculumId=${encodeURIComponent(id)}&after=${Date.now()}`, {
        headers: { 'X-User-Id': uid.trim() },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to load question.');
      setQuestion(data.question);
      setAttemptId(data.attemptId);
      setCurriculumTitle(data.curriculumTitle);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load question.');
    } finally {
      setLoading(false);
    }
  }

  async function checkAnswer() {
    if (!question || !attemptId) return;
    const row = rows.find((r) => r.objective_code === curriculumId && r.level === level);
    if (!row) return;
    setLoading(true);
    setError('');
    try {
      const id = curriculumRowId(row);
      const res = await fetch(`${API_BASE}/api/practice/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-User-Id': uid.trim() },
        body: JSON.stringify({
          attemptId,
          curriculumId: id,
          answer,
          question,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to check answer.');
      setResult({
        outcome: data.outcome,
        correctAnswer: data.correctAnswer,
        steps: data.steps,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to check answer.');
    } finally {
      setLoading(false);
    }
  }

  if (!uid.trim()) {
    return (
      <main className="practice-page">
        <h1>Practice</h1>
        <p className="practice-placeholder">
          Sign in is not connected yet. Practice will be available once sign-in is wired.
        </p>
        <label className="practice-dev">
          Development practice ID (temporary):
          <input
            value={uid}
            onChange={(e) => setUid(e.target.value)}
            onBlur={() => localStorage.setItem('medhora_dev_uid', uid)}
            placeholder="any id, e.g. dev-1"
          />
        </label>
      </main>
    );
  }

  return (
    <main className="practice-page">
      <h1>Practice</h1>
      <div className="practice-controls">
        <label>
          Level
          <select value={level} onChange={(e) => setLevel(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6].map((l) => (
              <option key={l} value={l}>Primary {l}</option>
            ))}
          </select>
        </label>
        <label>
          Topic
          <select value={curriculumId} onChange={(e) => setCurriculumId(e.target.value)}>
            {topics.map((t) => (
              <option key={t.objective_code} value={t.objective_code}>
                {t.topic} ({t.content_strand})
              </option>
            ))}
          </select>
        </label>
        <button onClick={loadNext} disabled={loading}>Start / Next question</button>
      </div>

      {error && <p className="practice-error">{error}</p>}

      {question && (
        <section className="practice-question">
          <p className="practice-title">{curriculumTitle}</p>
          <p className="practice-difficulty">Difficulty: {question.difficulty}</p>
          <p className="practice-text">{question.text}</p>

          {question.format === 'multiple_choice' ? (
            <div className="practice-choices">
              {question.choices?.map((c) => (
                <label key={c}>
                  <input
                    type="radio"
                    name="choice"
                    value={c}
                    checked={answer === c}
                    onChange={() => setAnswer(c)}
                  />
                  {c}
                </label>
              ))}
            </div>
          ) : (
            <input
              className="practice-answer"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Your answer"
            />
          )}

          <button onClick={checkAnswer} disabled={loading || !answer.trim()}>Check</button>

          {result && (
            <div className="practice-result">
              <p className={result.outcome === 'correct' ? 'practice-correct' : 'practice-incorrect'}>
                {result.outcome === 'correct' ? 'Correct!' : 'Not quite.'}
              </p>
              {result.outcome !== 'correct' && (
                <p>Correct answer: {result.correctAnswer}</p>
              )}
              <ol className="practice-steps">
                {result.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
              <button onClick={loadNext} disabled={loading}>Next question</button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
