// A background older than its pages (extension.md "After an update", blueprint "Messages"): an unpacked build
// rebuilt in place, or an update the browser hasn't restarted the background for, leaves the pages on the newest
// files and the service worker on the old ones. A call it has no handler for is the sign; the extension restarts
// itself so the newest copy answers, at most once an hour so a call it can never answer doesn't restart it in a loop.
// The background uses it for a call it doesn't know (`serve`); a page uses it when a background from before this
// file answers with the old "Unknown call" words (`createClient`). One guard covers both, kept in storage so it
// outlives the restart.
import type { OnUnknown } from '../shared/rpc';

export const RELOADED_KEY = 'rpcReloadedAt';
/** The least time between two self-restarts. */
export const RELOAD_GUARD_MS = 60 * 60 * 1000;
/** Long enough for the answer to reach the page before the restart closes it. */
export const RELOAD_DELAY_MS = 300;

export function createReloadForUnknown(
  now: () => number = Date.now,
  later: (run: () => void, ms: number) => void = (run, ms) => void setTimeout(run, ms),
): OnUnknown {
  // Several unknown calls at once (a page loading many things) restart it once.
  let restarting = false;
  return async () => {
    if (restarting) return 'restarting';
    // A content script can't restart the extension; its page says to reload it from the Extensions page instead.
    if (typeof chrome.runtime.reload !== 'function') return 'held';
    const last = (await chrome.storage.local.get(RELOADED_KEY))[RELOADED_KEY];
    // A time ahead of now (a clock set back) doesn't hold it forever.
    if (typeof last === 'number' && last <= now() && now() - last < RELOAD_GUARD_MS) return 'held';
    restarting = true;
    await chrome.storage.local.set({ [RELOADED_KEY]: now() });
    later(() => chrome.runtime.reload(), RELOAD_DELAY_MS);
    return 'restarting';
  };
}
