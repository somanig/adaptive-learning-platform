import type { User } from 'firebase/auth';
import { medhoraRequest } from './api';
import type { PracticeMethodId, PracticeQuestion } from './practiceMethods';

export const MAX_ANSWER_DRAFT = 200;

export type PracticePlace = {
  curriculumId: string;
  topic: string;
  method: PracticeMethodId;
  questionNumber: number;
  attemptId: string;
  guidedStep: number;
  answerDraft: string;
  updatedAt: string;
  question: PracticeQuestion;
};

export type PlaceDraft = {
  attemptId: string;
  method: PracticeMethodId;
  questionNumber: number;
  guidedStep: number;
  answerDraft: string;
};

export async function readPracticePlace(user: User): Promise<PracticePlace | null> {
  const data = await medhoraRequest<{ place: PracticePlace | null }>(user, '/api/me/practice-resume');
  return data.place ?? null;
}

export async function savePracticePlace(user: User, draft: PlaceDraft): Promise<boolean> {
  const data = await medhoraRequest<{ saved?: boolean }>(user, '/api/me/practice-resume', {
    method: 'PUT',
    body: JSON.stringify({ ...draft, answerDraft: draft.answerDraft.slice(0, MAX_ANSWER_DRAFT) }),
  });
  return data.saved !== false;
}

export async function clearPracticePlace(user: User): Promise<void> {
  await medhoraRequest(user, '/api/me/practice-resume', { method: 'DELETE' });
}
