// A resync that is not finished until every tab it set out to read is read (each product's
// docs/specs/012-collaboration/resync-without-reload.md "A tab that can't be read is read again"). The room says
// `resync` once per gap: a tab whose fetch failed then used to stay as it was before the gap, with nothing on screen
// to say so. What a run missed is read again after a while, until it is or the editor closes. The same read answers
// an autosave refused because someone else saved the tab (`catchUpRef`, delta-saves.md "A save over a newer copy").
import { useCallback, useEffect, useRef, type MutableRefObject } from 'react';
import { awaySince, noteRoomCaughtUp } from '../../lib/away-edits';
import { useAssignRef, useLatest } from '../ui/useLatest';

/** `tabIds` narrows a resync to those tabs; `again` marks one that finishes an earlier run; `joined` is the first join of
 *  the room, which reads only what was stored since the page did; `away`: what is unsaved here was edited while the room
 *  was gone (away-edits.ts). */
export type ResyncScope = { tabIds?: string[]; again?: boolean; joined?: boolean; away?: boolean };
/** The tabs a run could not read, and whether it could not read the item's own list. */
export type ResyncMissed = { tabIds: string[]; list: boolean };

// 2s, 4s, 8s, ... then a minute between tries. Safe range for the first: 1 s to 10 s.
const FIRST_RETRY_MS = 2_000;
const LONGEST_RETRY_MS = 60_000;
// Tries in a row before a tab that still can't be read is left for the next resync or save. Safe range: 5 to 60.
const MAX_RETRIES = 20;

export function useResyncRetry(
  run: (scope?: ResyncScope) => Promise<ResyncMissed>,
  catchUpRef?: MutableRefObject<((tabId: string) => Promise<boolean>) | null>,
): (scope?: { tabIds?: string[]; joined?: boolean }) => Promise<void> {
  const runRef = useLatest(run);
  // `away`: the run that missed them read after a gap, and so does the one that reads them again.
  const missedRef = useRef<{ tabIds: Set<string>; list: boolean; away: boolean }>({
    tabIds: new Set(),
    list: false,
    away: false,
  });
  const timerRef = useRef<number | null>(null);
  const triesRef = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = null;
    };
  }, []);

  // The function below, for its own timer.
  const runAgainRef = useRef<((scope?: ResyncScope) => Promise<ResyncMissed>) | null>(null);
  const runAndNote = useCallback(
    async (scope?: ResyncScope): Promise<ResyncMissed> => {
      const owed = missedRef.current;
      const since = awaySince();
      const away = since > 0 || (scope?.again === true && owed.away);
      const missed = await runRef.current(away ? { ...scope, away } : scope);
      // The whole item read again after a gap: what is unsaved here now lies over what was missed.
      if (!scope?.tabIds) noteRoomCaughtUp(since);
      // A run answers for the tabs it read: those it did not miss are no longer owed.
      if (scope?.tabIds) for (const id of scope.tabIds) owed.tabIds.delete(id);
      else {
        owed.tabIds.clear();
        owed.list = missed.list;
      }
      for (const id of missed.tabIds) owed.tabIds.add(id);
      owed.away = away && (owed.tabIds.size > 0 || owed.list);
      const later = () => {
        if (owed.tabIds.size === 0 && !owed.list) {
          triesRef.current = 0;
          return;
        }
        if (!mounted.current || timerRef.current !== null || triesRef.current >= MAX_RETRIES)
          return;
        const delay = Math.min(LONGEST_RETRY_MS, FIRST_RETRY_MS * 2 ** triesRef.current++);
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          void runAgainRef.current?.(
            owed.list ? { again: true } : { tabIds: [...owed.tabIds], again: true },
          );
        }, delay);
      };
      later();
      return missed;
    },
    [runRef],
  );
  useAssignRef(runAgainRef, runAndNote);
  const unused = useRef<((tabId: string) => Promise<boolean>) | null>(null);
  const catchUp = useCallback(
    async (tabId: string) => !(await runAndNote({ tabIds: [tabId] })).tabIds.includes(tabId),
    [runAndNote],
  );
  useAssignRef(catchUpRef ?? unused, catchUp);

  return useCallback(
    async (scope) => {
      // A new gap, or a new reason to read: the count of tries starts again.
      triesRef.current = 0;
      await runAndNote(scope);
    },
    [runAndNote],
  );
}
