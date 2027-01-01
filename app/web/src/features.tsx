import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { useSession } from './session';

export interface Subject {
  slug: string;
  name: string;
  blurb: string;
  accent: string;
  objectives: number;
}

export interface UpdateItem {
  id: string;
  title: string;
  body: string;
  audience: string;
  kind: 'update' | 'upcoming';
  startsAt: string;
  endsAt: string | null;
}

export interface FeatureFlags {
  tutor: boolean;
  chill: boolean;
  stories: boolean;
  petShop: boolean;
  studyCircle: boolean;
  lessons: boolean;
  donations: boolean;
  teacherView: boolean;
}

export interface Features {
  role: string;
  isTeacher: boolean;
  subjects: Subject[];
  flags: FeatureFlags;
  methods: { method: string; label: string }[];
  updates: UpdateItem[];
  maxFriends: number;
}

interface FeaturesValue {
  features: Features | null;
  ready: boolean;
  subject: string;
  setSubject: (slug: string) => void;
  refresh: () => Promise<void>;
}

const SUBJECT_KEY = 'medhora.subject';
const FeaturesContext = createContext<FeaturesValue | null>(null);

export function FeaturesProvider(props: { children: React.ReactNode }): JSX.Element {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const [features, setFeatures] = useState<Features | null>(null);
  const [ready, setReady] = useState(false);
  const [subject, setSubjectState] = useState<string>(() => window.localStorage.getItem(SUBJECT_KEY) ?? 'maths');

  const refresh = useCallback(async (): Promise<void> => {
    // These settings need a signed-in account, so a visitor only gets the sign-in screen.
    if (!userId) {
      setFeatures(null);
      setReady(true);
      return;
    }
    try {
      const result = await api<Features>('/api/features');
      setFeatures(result);
      if (result.subjects.length > 0 && !result.subjects.some((entry) => entry.slug === subject)) {
        const first = result.subjects[0]?.slug ?? 'maths';
        setSubjectState(first);
        window.localStorage.setItem(SUBJECT_KEY, first);
      }
    } catch {
      setFeatures(null);
    } finally {
      setReady(true);
    }
  }, [subject, userId]);

  useEffect(() => {
    void refresh();
    // Reload when the account changes; the subject is refreshed explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const setSubject = useCallback((slug: string): void => {
    setSubjectState(slug);
    window.localStorage.setItem(SUBJECT_KEY, slug);
  }, []);

  const value = useMemo<FeaturesValue>(
    () => ({ features, ready, subject, setSubject, refresh }),
    [features, ready, subject, setSubject, refresh],
  );

  return <FeaturesContext.Provider value={value}>{props.children}</FeaturesContext.Provider>;
}

export function useFeatures(): FeaturesValue {
  const value = useContext(FeaturesContext);
  if (!value) throw new Error('Features provider is missing.');
  return value;
}

/** The subject tab strip: see the subjects, switch the one you are working on. */
export function SubjectTabs(props: { compact?: boolean }): JSX.Element | null {
  const { features, subject, setSubject } = useFeatures();
  if (!features || features.subjects.length === 0) return null;
  return (
    <div className="subject-tabs" role="tablist" aria-label="Subjects">
      {features.subjects.map((entry) => (
        <button
          key={entry.slug}
          type="button"
          role="tab"
          aria-selected={entry.slug === subject}
          className={entry.slug === subject ? 'subject-tab current' : 'subject-tab'}
          style={{ borderColor: entry.accent }}
          onClick={() => setSubject(entry.slug)}
        >
          <span className="subject-dot" style={{ background: entry.accent }} aria-hidden="true" />
          {entry.name}
          {props.compact ? null : <span className="subject-count">{entry.objectives}</span>}
        </button>
      ))}
    </div>
  );
}
