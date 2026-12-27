// Calls from any tab (extension.md "Calls from any tab"): the calls the person can join, the call windows the
// extension opened (the badge turns green while one is open), and a notification when a new call starts.
import type { LiveCall } from '../shared/types';

export const SEEN_KEY = 'callsSeen';
/** The call windows open, kept for the session: the browser stops an idle background within a minute, and the next
 *  one must still paint the badge green while a call window is open. */
const WINDOWS_KEY = 'callWindows';

export function createCalls() {
  const windows = new Set<number>();
  const listeners = new Set<(inCall: boolean) => void>();
  const changed = () => {
    for (const listen of listeners) listen(windows.size > 0);
  };
  const save = () => void chrome.storage.session.set({ [WINDOWS_KEY]: [...windows] });
  chrome.windows.onRemoved.addListener((id) => {
    if (!windows.delete(id)) return;
    save();
    changed();
  });
  // A background started again: the call windows a stopped one opened, those still open.
  void (async () => {
    const stored = (await chrome.storage.session.get(WINDOWS_KEY))[WINDOWS_KEY] as
      number[] | undefined;
    if (!stored?.length) return;
    const open = await Promise.all(
      stored.map((id) =>
        chrome.windows.get(id).then(
          () => id,
          () => null,
        ),
      ),
    );
    const before = windows.size;
    for (const id of open) if (id !== null) windows.add(id);
    save();
    if (windows.size !== before) changed();
  })();

  return {
    inCall: () => windows.size > 0,
    opened: (windowId: number) => {
      windows.add(windowId);
      save();
      changed();
    },
    onChange: (listen: (inCall: boolean) => void) => {
      listeners.add(listen);
      return () => listeners.delete(listen);
    },
    /** The calls in `now` that were not on at the last look; the first look after a start reports none. */
    async fresh(now: LiveCall[]): Promise<LiveCall[]> {
      const stored = (await chrome.storage.session.get(SEEN_KEY))[SEEN_KEY] as string[] | undefined;
      await chrome.storage.session.set({ [SEEN_KEY]: now.map((c) => c.itemId) });
      if (!stored) return [];
      const seen = new Set(stored);
      return now.filter((c) => !seen.has(c.itemId));
    },
  };
}
