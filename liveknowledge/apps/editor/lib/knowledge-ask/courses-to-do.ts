// How many courses wait for me, for the footer's Courses tab badge (docs/specs/030-knowledgebase/courses.md "Study and
// Build"): the Open courses I may take that I have not passed. Fetched once a knowledgebase's tabs show, and set again
// whenever the Courses view loads its list, so finishing a course takes it off the badge at once.
import { useEffect, useSyncExternalStore } from 'react';
import type { CoursesResponse } from '@liveknowledge/api-schema';
import { apiCourses } from '@/lib/api/courses';
import type { KnowledgeCaller } from '@/lib/api/knowledge';

type Held = { documentId: string; count: number } | null;

let held: Held = null;
const listeners = new Set<() => void>();

function set(next: Held) {
  held = next;
  for (const l of listeners) l();
}

/** The count a list of courses gives: Open, and not passed by me. */
export function coursesToDoOf(data: CoursesResponse): number {
  return data.courses.filter((c) => c.state === 'open' && !c.mine.passed).length;
}

/** A course just passed in Study: one fewer at once, before the list is read again. */
export function noteCoursePassed(documentId: string): void {
  if (held?.documentId === documentId && held.count > 0) set({ documentId, count: held.count - 1 });
}

/** The Courses view's list, as it loads, keeps the badge true. */
export function publishCoursesToDo(documentId: string, data: CoursesResponse): void {
  set({ documentId, count: coursesToDoOf(data) });
}

/** The badge's count for this knowledgebase, or 0 while it is unknown, offline or nobody is signed in. */
export function useCoursesToDo(
  who: KnowledgeCaller | undefined,
  documentId: string | undefined,
  off: boolean,
): number {
  const now = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => held,
    () => null,
  );
  useEffect(() => {
    if (!who || !documentId || off) return;
    const abort = new AbortController();
    apiCourses(who, documentId, abort.signal)
      .then((data) => !abort.signal.aborted && publishCoursesToDo(documentId, data))
      .catch(() => undefined);
    return () => abort.abort();
  }, [who, documentId, off]);
  return now && now.documentId === documentId ? now.count : 0;
}
