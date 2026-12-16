'use client';

// The course open in the Courses view, in the address (docs/specs/030-knowledgebase/courses.md "Where it shows"):
// `?view=courses&course=<id>`, so an Inbox row, a link or Back lands on the course itself.
import { useSyncExternalStore } from 'react';
import { showKnowledgeView, subscribeKnowledgeView } from './knowledge-view';

export const COURSE_PARAM = 'course';
const ID = /^[A-Za-z0-9_-]{1,128}$/;

/** The course an address names; null for the list, or for anything that is not an id. */
export function courseOf(search: string): string | null {
  const named = new URLSearchParams(search).get(COURSE_PARAM);
  return named !== null && ID.test(named) ? named : null;
}

const search = () => window.location.search;
const serverSearch = () => '';

/** The open course, re-rendering on a press, Back or Forward. */
export function useOpenCourse(): string | null {
  return courseOf(useSyncExternalStore(subscribeKnowledgeView, search, serverSearch));
}

/** Opens a course (a new entry, so Back returns to the list), or the list for null. */
export function showCourse(id: string | null, opts: { replace?: boolean } = {}): void {
  showKnowledgeView('courses', {
    query: id ? { [COURSE_PARAM]: id } : {},
    ...(opts.replace ? { replace: true } : {}),
  });
}

export const PANEL_PARAM = 'panel';

/** A link's ask to open a course's Results (`&panel=results`, a team's Courses tab's Results): read once, then left. */
export function resultsAsked(search: string): boolean {
  return new URLSearchParams(search).get(PANEL_PARAM) === 'results';
}

export const STEP_PARAM = 'step';

/** A link's ask to open a course in Study at one of its pages (`&step=<id>`, a sign-off's Open Request in the Inbox,
 *  courses.md "Where it shows"): read once, then dropped from the address. Null for none, or for anything not an id. */
export function stepOf(search: string): string | null {
  const named = new URLSearchParams(search).get(STEP_PARAM);
  return named !== null && ID.test(named) ? named : null;
}

/** The page an address asks to open (`stepOf`), re-rendering as the address changes. */
export function useAskedStep(): string | null {
  return stepOf(useSyncExternalStore(subscribeKnowledgeView, search, serverSearch));
}
