// Learn or Build in the Courses view (docs/specs/030-knowledgebase/courses.md "Learn and Build"): Learn for everyone
// until they switch, then what they chose, kept in this browser. Storage that throws reads as Learn.
import { useSyncExternalStore } from 'react';

export type CoursesMode = 'learn' | 'build';

const KEY = 'liveknowledge:courses-mode:v1';
const listeners = new Set<() => void>();
let held: CoursesMode | null = null;

function read(): CoursesMode {
  if (held) return held;
  try {
    held = localStorage.getItem(KEY) === 'build' ? 'build' : 'learn';
  } catch {
    held = 'learn';
  }
  return held;
}

export function setCoursesMode(mode: CoursesMode): void {
  held = mode;
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // A browser that keeps nothing still switches, for this visit.
  }
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useCoursesMode(): CoursesMode {
  return useSyncExternalStore(subscribe, read, () => 'learn');
}
