// A timeout that counts only the time the page is in view and running (each product's
// docs/specs/007-editor/load-recovery.md "Time the page was away"). An opening screen's 10-second message and the load's
// 30-second watchdog measured the wall clock, so a page that was hidden or suspended part way through a load (a tab
// in the background, a phone switching apps, a laptop asleep) came back with both deadlines long past: the message
// and the watchdog fired together the moment it ran again, and the self-healing reload threw away a load that landed
// a few seconds later (Work Tracker 1624). Here the clock stops while the page is hidden, and a timer that fires far
// later than it was due (the page was suspended while still counted as visible) is taken as the page having been
// away, never as the deadline having passed.

/** A timer that fires this much later than it was due means the page was suspended, not slow. */
export const SUSPENDED_AFTER_MS = 5_000;
/** The least time a deadline gets once the page is back: what stalled while it was away needs a moment to finish. */
export const RESUME_GRACE_MS = 10_000;

/** What the timer reads of the document: whether the page is in view, and when that changes. */
export type VisibilityDoc = Pick<
  Document,
  'visibilityState' | 'addEventListener' | 'removeEventListener'
>;

export type VisibleTimerDeps = {
  now?: () => number;
  /** Null: no document (the server, a worker), so the page counts as always in view. */
  doc?: VisibilityDoc | null;
};

// Held while the page waits on the person (Where Should New Files Go?): that wait is theirs, not a slow load.
let held = 0;
const holdChanged = new Set<() => void>();

/** Stops every visible timer until the returned release is called. */
export function holdVisibleTimers(): () => void {
  held += 1;
  holdChanged.forEach((changed) => changed());
  let released = false;
  return () => {
    if (released) return;
    released = true;
    held -= 1;
    holdChanged.forEach((changed) => changed());
  };
}

/** Calls `onFire` once `ms` of visible, running time has passed. `cancel` stops it; it never fires after. */
export function startVisibleTimer(
  ms: number,
  onFire: () => void,
  deps: VisibleTimerDeps = {},
): { cancel: () => void } {
  const now = deps.now ?? Date.now;
  const doc = deps.doc !== undefined ? deps.doc : typeof document === 'undefined' ? null : document;
  const grace = Math.min(ms, RESUME_GRACE_MS);
  let remaining = ms;
  let segmentStart = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let done = false;
  // One restart per deadline: a page whose timers keep running late while in view is starved, not away, and the
  // deadline then fires on its next late tick rather than restarting forever.
  let restarted = false;

  const hidden = () => held > 0 || doc?.visibilityState === 'hidden';

  function arm(): void {
    if (done || timer !== null || hidden()) return;
    segmentStart = now();
    timer = setTimeout(tick, remaining);
  }

  function tick(): void {
    timer = null;
    const late = now() - segmentStart - remaining;
    if (late > SUSPENDED_AFTER_MS && !restarted) {
      restarted = true;
      // The page was suspended while it counted as in view: how much of the wait it really ran is unknown, so the
      // deadline starts again from the grace rather than firing on a clock that kept going without it.
      remaining = grace;
      arm();
      return;
    }
    stop();
    onFire();
  }

  function onVisibility(): void {
    if (hidden()) {
      if (timer === null) return;
      clearTimeout(timer);
      timer = null;
      remaining = Math.max(0, remaining - (now() - segmentStart));
      return;
    }
    remaining = Math.max(remaining, grace);
    arm();
  }

  function stop(): void {
    done = true;
    if (timer !== null) clearTimeout(timer);
    timer = null;
    doc?.removeEventListener('visibilitychange', onVisibility);
    holdChanged.delete(onVisibility);
  }

  doc?.addEventListener('visibilitychange', onVisibility);
  holdChanged.add(onVisibility);
  arm();
  return { cancel: stop };
}
