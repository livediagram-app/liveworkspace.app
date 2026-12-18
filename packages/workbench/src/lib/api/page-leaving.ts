// Whether a failed request is the page going away (each product's docs/specs/017-telemetry/telemetry.md,
// `Network.<Method>.<Route>`). Leaving a page cancels its requests still in flight, and Safari and Firefox reject
// them with a plain TypeError ("Load failed", "NetworkError when attempting to fetch resource"), not an AbortError,
// so the failure looked like the network's. The stale chunk recovery's own reload did it on mount: in
// production `Network.Get.Capabilities` tracked `Error·Client·StaleChunkReload` day for day, the capabilities ask the
// editor makes as it mounts cut off by the reload.
//
// The browser says a page is leaving on `beforeunload` (any navigation: a link, a reload, the recovery's load) and
// on `pagehide` (where beforeunload does not fire: iOS, a discarded tab), but a cancelled request can reject a
// moment before either. So a failure waits LEAVING_GRACE_MS before it is reported, and is dropped when a leave
// signal came within that window either side of it: the page that leaves never reports, and one that stays reports
// a second late, which batched telemetry never notices. A `pageshow` (back from the back/forward cache) is the page
// here again. The listeners go on when the api core is made, so a leave before the first failure is seen. A
// beforeunload that the person cancels (a prompt over unsaved work) costs only the failures in the grace window
// around it.

/** How long either side of a failure a leave signal makes it the page going away. */
export const LEAVING_GRACE_MS = 1_000;

let lastLeaveAt: number | null = null;
let hidden = false;
let listening = false;

function listen(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('beforeunload', () => {
    lastLeaveAt = Date.now();
  });
  window.addEventListener('pagehide', () => {
    lastLeaveAt = Date.now();
    hidden = true;
  });
  // Back from the back/forward cache. The leave stays noted: a request it cut off is reported, if at all, by a
  // timer that runs only now, and is still the page having left.
  window.addEventListener('pageshow', () => {
    hidden = false;
  });
}

function leftNear(at: number): boolean {
  return hidden || (lastLeaveAt !== null && Math.abs(lastLeaveAt - at) <= LEAVING_GRACE_MS);
}

/**
 * Run `report` for a failure that happened now, unless the page turns out to be leaving: at once outside the
 * browser (nothing leaves there), else after the grace window, and never when a leave signal came within it.
 */
export function reportUnlessLeaving(report: () => void): void {
  if (typeof window === 'undefined') {
    report();
    return;
  }
  listen();
  const at = Date.now();
  if (leftNear(at)) return;
  setTimeout(() => {
    if (!leftNear(at)) report();
  }, LEAVING_GRACE_MS);
}

// Install the listeners now, so a leave that comes before the first failure is seen. Called by the api core.
export function watchPageLeaving(): void {
  listen();
}

// Tests only: a fresh page.
export function resetPageLeavingForTests(): void {
  lastLeaveAt = null;
  hidden = false;
}
