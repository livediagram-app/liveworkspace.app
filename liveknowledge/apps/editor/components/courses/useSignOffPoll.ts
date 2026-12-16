'use client';

// Study reads the course again now and then while a sign-off is in play (courses.md "Sign-off", "Seeing it land"):
// for the learner while their own sign-off waits, and for the signer while the open step holds a Sign-off they sign, so
// Signed Off, a decline or a new ask shows without a reload. Only while the tab is shown; and at once when it is shown
// again (the signer coming back from the Inbox's notice). Never in a preview.
import { useEffect, useRef } from 'react';
import type { CourseResponse, LearnerQuestion } from '@liveknowledge/api-schema';

/** How often Study reads the course again while a sign-off is in play. */
export const SIGN_OFF_POLL_MS = 30_000;

/** Whether the learner has a Sign-off of their own waiting on its signer. */
export const waitsOnSignOff = (d: CourseResponse | null): boolean =>
  !!d &&
  (d.questions as LearnerQuestion[]).some(
    (q) => q.body.style === 'sign_off' && q.mine?.mark === 'waiting',
  );

/** Whether the step open holds a Sign-off the reader signs (its `waiting` list is theirs, empty or not). */
export const signsOnStep = (d: CourseResponse | null, step: string | null): boolean =>
  !!d &&
  !!step &&
  (d.questions as LearnerQuestion[]).some(
    (q) => q.step === step && q.body.style === 'sign_off' && q.waiting !== undefined,
  );

/** Calls `read` every SIGN_OFF_POLL_MS while `active` and the tab is visible, and when the tab is shown again. */
export function useSignOffPoll(active: boolean, read: (signal: AbortSignal) => void): void {
  const latest = useRef(read);
  useEffect(() => {
    latest.current = read;
  }, [read]);
  useEffect(() => {
    if (!active) return;
    const abort = new AbortController();
    const tick = () => {
      if (document.visibilityState === 'visible') latest.current(abort.signal);
    };
    const timer = window.setInterval(tick, SIGN_OFF_POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      abort.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [active]);
}
