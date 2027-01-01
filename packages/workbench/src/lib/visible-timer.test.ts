import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  holdVisibleTimers,
  RESUME_GRACE_MS,
  startVisibleTimer,
  SUSPENDED_AFTER_MS,
} from './visible-timer';

// Each product's docs/specs/007-editor/load-recovery.md "Time the page was away".

// A document whose visibility the test sets, firing visibilitychange as the browser would.
function fakeDoc(initial: DocumentVisibilityState = 'visible') {
  const target = new EventTarget();
  const doc = {
    visibilityState: initial,
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    set(state: DocumentVisibilityState) {
      doc.visibilityState = state;
      target.dispatchEvent(new Event('visibilitychange'));
    },
  };
  return doc;
}

let now: number;
const clock = () => now;
// Advances the fake timers and the clock together, as a page that keeps running does.
const run = (ms: number) => {
  now += ms;
  vi.advanceTimersByTime(ms);
};

beforeEach(() => {
  vi.useFakeTimers();
  now = 1_000;
});
afterEach(() => {
  vi.useRealTimers();
});

describe('startVisibleTimer', () => {
  it('fires once the time has passed in view', () => {
    const fire = vi.fn();
    startVisibleTimer(30_000, fire, { now: clock, doc: fakeDoc() });
    run(29_999);
    expect(fire).not.toHaveBeenCalled();
    run(1);
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it('stops the clock while the page is hidden and carries on from where it was', () => {
    const fire = vi.fn();
    const doc = fakeDoc();
    startVisibleTimer(30_000, fire, { now: clock, doc });
    run(25_000);
    doc.set('hidden');
    run(10 * 60_000);
    expect(fire).not.toHaveBeenCalled();
    doc.set('visible');
    // Five seconds were left, but the page gets the grace to let what stalled finish.
    run(RESUME_GRACE_MS - 1);
    expect(fire).not.toHaveBeenCalled();
    run(1);
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it('keeps more than the grace when that much was left', () => {
    const fire = vi.fn();
    const doc = fakeDoc();
    startVisibleTimer(30_000, fire, { now: clock, doc });
    run(2_000);
    doc.set('hidden');
    run(60_000);
    doc.set('visible');
    run(27_999);
    expect(fire).not.toHaveBeenCalled();
    run(1);
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it('does not start counting for a page opened in the background until it is shown', () => {
    const fire = vi.fn();
    const doc = fakeDoc('hidden');
    startVisibleTimer(10_000, fire, { now: clock, doc });
    run(60_000);
    expect(fire).not.toHaveBeenCalled();
    doc.set('visible');
    run(10_000);
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it('takes a timer that fires far past its time as the page having been suspended, not as the deadline', () => {
    const fire = vi.fn();
    startVisibleTimer(30_000, fire, { now: clock, doc: fakeDoc() });
    // The machine slept: the wall clock moved on 20 minutes while the timer waited, then it ran.
    now += 20 * 60_000;
    vi.advanceTimersByTime(30_000);
    expect(fire).not.toHaveBeenCalled();
    run(RESUME_GRACE_MS);
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it('restarts once per deadline, then fires on the next late tick', () => {
    const fire = vi.fn();
    startVisibleTimer(30_000, fire, { now: clock, doc: fakeDoc() });
    now += 20 * 60_000;
    vi.advanceTimersByTime(30_000);
    expect(fire).not.toHaveBeenCalled();
    // Still late on the grace: a starved page, not one that was away.
    now += RESUME_GRACE_MS + SUSPENDED_AFTER_MS + 1;
    vi.advanceTimersByTime(RESUME_GRACE_MS);
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it('still fires when a timer runs a little late', () => {
    const fire = vi.fn();
    startVisibleTimer(10_000, fire, { now: clock, doc: fakeDoc() });
    now += 10_000 + SUSPENDED_AFTER_MS;
    vi.advanceTimersByTime(10_000);
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it('never fires once cancelled, even after the page comes back', () => {
    const fire = vi.fn();
    const doc = fakeDoc();
    const timer = startVisibleTimer(10_000, fire, { now: clock, doc });
    doc.set('hidden');
    timer.cancel();
    doc.set('visible');
    run(60_000);
    expect(fire).not.toHaveBeenCalled();
  });

  it('ignores a second hide and a show while already counting', () => {
    const fire = vi.fn();
    const doc = fakeDoc();
    startVisibleTimer(10_000, fire, { now: clock, doc });
    doc.set('visible');
    doc.set('hidden');
    doc.set('hidden');
    doc.set('visible');
    run(10_000);
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it('counts every moment as in view with no document, and reads the real clock and document by default', () => {
    const fire = vi.fn();
    startVisibleTimer(5_000, fire, { now: clock, doc: null });
    run(5_000);
    expect(fire).toHaveBeenCalledTimes(1);
    const byDefault = vi.fn();
    startVisibleTimer(5_000, byDefault);
    vi.advanceTimersByTime(5_000);
    expect(byDefault).toHaveBeenCalledTimes(1);
  });

  it("reads the page's own document when there is one", () => {
    const doc = fakeDoc('hidden');
    vi.stubGlobal('document', doc);
    try {
      const fire = vi.fn();
      startVisibleTimer(5_000, fire);
      vi.advanceTimersByTime(60_000);
      expect(fire).not.toHaveBeenCalled();
      doc.set('visible');
      vi.advanceTimersByTime(5_000);
      expect(fire).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('stands still while the page waits on the person, and runs on once they have answered', () => {
    const fire = vi.fn();
    const release = holdVisibleTimers();
    startVisibleTimer(5_000, fire, { now: clock, doc: null });
    run(60_000);
    expect(fire).not.toHaveBeenCalled();
    release();
    release();
    run(5_000);
    expect(fire).toHaveBeenCalledTimes(1);
  });
});
