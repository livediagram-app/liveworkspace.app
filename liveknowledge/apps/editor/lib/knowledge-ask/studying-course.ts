'use client';

// Whether a course is being taken (courses.md "Study and Build"): Study raises it while it shows, and the top row
// leaves out Call and Share then (owner, 2026-12-15), as they are about the knowledgebase, not the course.
import { useEffect, useSyncExternalStore } from 'react';

let studying = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Raised while the calling component shows. */
export function useStudyingCourseFlag(): void {
  useEffect(() => {
    studying += 1;
    notify();
    return () => {
      studying -= 1;
      notify();
    };
  }, []);
}

export function useStudyingCourse(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => studying > 0,
    () => false,
  );
}
