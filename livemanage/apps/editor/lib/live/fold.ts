// Many changes folded into few reads (livemanage/docs/specs/007-editor/screens.md "Two people at once").

/** The least time between two reads, longer with each that follows soon after the last. */
const GAPS_MS = [1_000, 2_000, 3_000] as const;
/** This long with no read and the next change is read at once again. */
const QUIET_MS = 5_000;
/** How long a change waits at least, for the one that comes with it, and at most how much more, so pages never ask together. */
const SETTLE_MS = 150;
const SPREAD_MS = 250;

/** Something changed: `read` runs soon, once for all that is asked meanwhile. A page out of sight waits until it is looked at. */
export function foldReads(read: () => void) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let waiting = false;
  let last = -Infinity;
  let step = 0;

  const run = () => {
    timer = null;
    waiting = document.visibilityState === 'hidden';
    if (waiting) return;
    last = Date.now();
    read();
  };
  const ask = () => {
    if (timer !== null || waiting) return;
    const now = Date.now();
    if (now - last > QUIET_MS) step = 0;
    const gap = last + GAPS_MS[step]!;
    step = Math.min(step + 1, GAPS_MS.length - 1);
    timer = setTimeout(run, Math.max(now, gap) - now + SETTLE_MS + Math.random() * SPREAD_MS);
  };
  const seen = () => {
    if (!waiting || document.visibilityState === 'hidden') return;
    waiting = false;
    ask();
  };
  document.addEventListener('visibilitychange', seen);
  return {
    ask,
    stop: () => {
      if (timer !== null) clearTimeout(timer);
      document.removeEventListener('visibilitychange', seen);
    },
  };
}
