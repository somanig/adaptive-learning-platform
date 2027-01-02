import type { User } from 'firebase/auth';
import { medhoraRequest } from './api';

export type TeacherClass = {
  id: string;
  name: string;
  joinCode: string;
  createdAt: string;
  members: number;
};

export type RosterStudent = {
  displayName: string;
  primaryLevel: number | null;
  joinedAt: string;
};

export type StudentClass = {
  id: string;
  name: string;
  joinedAt: string;
};

export function fetchOwnedClasses(user: User) {
  return medhoraRequest<{ classes: TeacherClass[] }>(user, '/api/classes/owned');
}

export function createClass(user: User, name: string) {
  return medhoraRequest<{ class: { id: string; name: string; joinCode: string }; created: boolean }>(
    user, '/api/classes', { method: 'POST', body: JSON.stringify({ name }) },
  );
}

export function fetchClassRoster(user: User, classId: string) {
  return medhoraRequest<{ class: { id: string; name: string }; students: RosterStudent[] }>(
    user, `/api/classes/${encodeURIComponent(classId)}/roster`,
  );
}

export function fetchMyClasses(user: User) {
  return medhoraRequest<{ classes: StudentClass[] }>(user, '/api/classes/mine');
}

export function joinClass(user: User, code: string) {
  return medhoraRequest<{ class: { id: string; name: string }; joined: boolean; duplicate: boolean }>(
    user, '/api/classes/join', { method: 'POST', body: JSON.stringify({ code }) },
  );
}

export function leaveClass(user: User, classId: string) {
  return medhoraRequest<{ left: boolean }>(user, '/api/classes/leave', {
    method: 'POST',
    body: JSON.stringify({ classId }),
  });
}
