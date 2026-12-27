// The autosave's answer to a save refused because someone else saved the tab since this editor last had it (each
// product's docs/specs/006-*/delta-saves.md "A save over a newer copy"): the tab is read again under the unsaved edits
// here, and the save goes again at once. While one is read, and until the render that shows it, no save takes a
// snapshot: it would hold the old tab against the new baseline.
import { useEffect, useEffectEvent, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { debugLog } from '../../lib/debug-log';

// How many times in a row a tab's save may be refused for a newer copy before it goes over what is stored, as every
// save once did: people saving one tab without a pause must not hold each other's work back for good. Safe range: 2 to 10.
const STALE_SAVES_MAX = 4;
// How long a refused save waits for its tab to be read again. Safe range: 5 s to 60 s.
const CATCH_UP_WAIT_MS = 20_000;

export function useTabCatchUp(
  catchUpRef: MutableRefObject<((tabId: string) => Promise<boolean>) | null> | undefined,
  // Told when the tab could not be read: the save it belongs to has failed.
  onFailed: () => void,
) {
  const failed = useEffectEvent(onFailed);
  const startedRef = useRef(0);
  const [shown, setShown] = useState(0);
  // Counted by tab, so a save queued before its tab was read again is not sent after it.
  const byTabRef = useRef(new Map<string, number>());
  const runningRef = useRef(new Set<string>());
  // A tab's refusals in a row.
  const refusedRef = useRef(new Map<string, number>());
  const atOnceRef = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // The outcome in state, so a failure is told from an effect, where an effect event may be called.
  const [failures, setFailures] = useState(0);
  useEffect(() => {
    if (failures > 0) failed();
  }, [failures]);

  // A new object once each read is on screen, which runs the save effect again.
  return useMemo(() => {
    const run = async (tabId: string) => {
      if (runningRef.current.has(tabId)) return;
      debugLog('[autosave] reading a tab saved by someone else', { tabId });
      runningRef.current.add(tabId);
      startedRef.current++;
      byTabRef.current.set(tabId, (byTabRef.current.get(tabId) ?? 0) + 1);
      const read = catchUpRef?.current?.(tabId).catch(() => false) ?? Promise.resolve(false);
      let timer = 0;
      const tooLong = new Promise<boolean>((resolve) => {
        timer = window.setTimeout(() => resolve(false), CATCH_UP_WAIT_MS);
      });
      const caughtUp = await Promise.race([read, tooLong]);
      window.clearTimeout(timer);
      runningRef.current.delete(tabId);
      if (!mounted.current) return;
      if (caughtUp) {
        refusedRef.current.set(tabId, (refusedRef.current.get(tabId) ?? 0) + 1);
        atOnceRef.current = true;
      } else setFailures((n) => n + 1);
      setShown((n) => n + 1);
    };
    return {
      /** Whether a read is out, or not on screen yet. */
      reading: () => startedRef.current !== shown,
      /** What a save of the tab checks before it goes, or null when it goes over whatever is stored. */
      guardOf: (tabId: string) => {
        if (!catchUpRef?.current) return null;
        if ((refusedRef.current.get(tabId) ?? 0) >= STALE_SAVES_MAX) return null;
        const at = byTabRef.current.get(tabId);
        return { overtaken: () => byTabRef.current.get(tabId) !== at };
      },
      run,
      landed: (tabId: string) => void refusedRef.current.delete(tabId),
      /** Whether the next save goes without the debounce, until one starts. */
      saveAtOnce: () => atOnceRef.current,
      saveStarts: () => {
        atOnceRef.current = false;
      },
    };
  }, [catchUpRef, shown]);
}
