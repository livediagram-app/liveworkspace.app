import {
  useCallback,
  type Dispatch,
  type MutableRefObject,
  type RefObject,
  type SetStateAction,
} from 'react';
import type { LeaveAsIs } from '@liveworkspace/workbench/lib/remote-op-log';
import { peerElements, sitesUnderSnapshot } from './room-op-apply';
import type { Tab } from '@livesites/design';
import { apiLoadSite, apiLoadShared, apiLoadTabRevisioned } from '@/lib/api-client';
import { track } from '@/lib/telemetry';
import { closeStartsOnReplacedTabs } from '@liveworkspace/workbench/components/start/replaced-tab-starts';
import { startClosedKeys } from '@/components/start/start-closed-key';
import { rebaseLocalEdits } from './rebase-local-edits';
import {
  useResyncRetry,
  type ResyncMissed,
  type ResyncScope,
} from '@liveworkspace/workbench/hooks/editor/useResyncRetry';
import {
  closeSaveWindow,
  openSaveWindow,
  withElementOpsSince,
  type RemoteOpJournal,
} from './save-baseline';
import { loadResyncTabs, olderThanOwnSave } from '@liveworkspace/workbench/lib/resync-own-saves';
import { baseWithOwnSaves } from '@liveworkspace/workbench/lib/own-unanswered-saves';
import { announceUnheardSave } from '@liveworkspace/workbench/lib/api/tab-saved';
import {
  applyTabList,
  applyTabListOnScreen,
  tabListOf,
  type ResyncTabList,
} from './resync-tab-list';

// Re-hydrating a site in place after the room can't bridge our
// reconnect gap (docs/specs/012-collaboration/resync-without-reload.md). This used to be `window.location.reload()`:
// correct, but it also threw away the viewport, the selection, the whole
// undo stack, and any tab the user hadn't saved yet, for what is really
// just "re-read the tab rows from D1".
//
// What a reconnect gap can lose is the site's content: the tabs' content
// and the tab list and name (a peer's tab added, deleted, renamed or moved, or
// the site renamed, a `site-meta` op), so a full resync reads both back. Everything else the
// editor holds (which tab is active, where the canvas is panned, what's
// selected, presence) is either unaffected or re-established by the reconnect.
export function useRoomResync(opts: {
  siteId: string | null;
  selfId: string;
  sessionShareCode: string | null;
  tabsRef: MutableRefObject<Tab[]>;
  loadedTabIdsRef: MutableRefObject<Set<string>>;
  // A peer's op into the present and every undo / redo snapshot (historyApplyRemoteOp), which is what a resync brings:
  // Undo then takes back only the person's own edits, never what others changed during the gap.
  applyRemoteOp: (apply: (prev: Tab[]) => Tab[]) => void;
  // The autosave's baseline. Must move with the fetched content, or the
  // next tick diffs fresh server state against a stale mirror and PUTs
  // the pre-resync tabs straight back over it.
  lastSavedTabsRef: MutableRefObject<Tab[]>;
  setTabLoadErrors: Dispatch<SetStateAction<Set<string>>>;
  // Moves with the refetched content (useChangesetSeen). Stable.
  noteChangesetSeen: (tabId: string, rev: number) => void;
  // The latest revision this editor's own saves wrote for a tab (useTabRevisions): a fetched copy older than it
  // predates a save that landed mid-resync and is not applied (resync-without-reload.md). Stable.
  savedRevOf: (tabId: string) => number | undefined;
  // Filled with the read of one tab, for an autosave refused because someone else saved it (useTabRevisions).
  catchUpRef?: MutableRefObject<((tabId: string) => Promise<boolean>) | null>;
  // Peers' ops: an element op that lands while a tab is being read goes onto the copy read (save-baseline.ts).
  remoteOpJournalRef?: MutableRefObject<RemoteOpJournal>;
  // The room, told of a save from here that landed with nobody answering it (delta-saves.md "A save nobody answered").
  roomRef?: RefObject<Parameters<typeof announceUnheardSave>[2]>;
  // The site's own name, on screen and in the save baseline: a peer's rename is a lost
  // `site-meta` op too, so the stored name comes back with the list.
  setSiteName: Dispatch<SetStateAction<string>>;
  lastSavedNameRef: MutableRefObject<string>;
}) {
  const {
    siteId,
    selfId,
    sessionShareCode,
    tabsRef,
    loadedTabIdsRef,
    applyRemoteOp,
    lastSavedTabsRef,
    setTabLoadErrors,
    noteChangesetSeen,
    savedRevOf,
    catchUpRef,
    remoteOpJournalRef,
    roomRef,
    setSiteName,
    lastSavedNameRef,
  } = opts;

  // `tabIds` narrows the refetch to the tabs a relayed changeset could not bring
  // (docs/specs/024-agents/agent-changesets.md "What the room does"): an oversize relay, or one
  // that missed an earlier changeset. That is no resync, so it is not counted as one.
  const run = useCallback(
    async (scope?: ResyncScope): Promise<ResyncMissed> => {
      if (!siteId) return { tabIds: [], list: false };
      if (!scope?.tabIds && !scope?.again) track('Error', 'Client', 'RealtimeResync');
      // Only tabs we actually hold content for. An unvisited placeholder has
      // nothing to correct, and usePerTabLoad will fetch it on first open
      // anyway: refetching it here would just race that.
      const targets = tabsRef.current
        .map((t) => t.id)
        .filter((id) => loadedTabIdsRef.current.has(id))
        .filter((id) => !scope?.tabIds || scope.tabIds.includes(id));
      // Read again later (useResyncRetry): a tab whose read failed, or that a save from here overtook twice.
      const missed = new Set<string>();
      const journal = remoteOpJournalRef?.current;
      const mark = journal ? openSaveWindow(journal) : 0;
      let entries: RemoteOpJournal['entries'] = [];
      const [list, fetched] = await Promise.all([
        // The tab list, on a full resync only: a narrowed refetch is about content alone.
        scope?.tabIds ? null : loadTabList(selfId, siteId, sessionShareCode),
        // A copy that a save from here overtook on the wire is fetched once more (loadResyncTabs).
        loadResyncTabs(
          targets,
          async (id) => {
            try {
              missed.delete(id);
              // Held as the copy saves are made over only once it is on screen, below.
              return await apiLoadTabRevisioned(selfId, siteId, id, sessionShareCode, {
                hold: false,
              });
            } catch {
              missed.add(id);
              return null;
            }
          },
          savedRevOf,
        ),
      ]).finally(() => {
        // Its entries are read below, in this same turn, before another save can empty them.
        if (journal) entries = journal.entries;
        if (journal) closeSaveWindow(journal);
      });
      const byId = new Map<string, Tab>();
      const revs = new Map<string, number>();
      const holds: ((() => void) | undefined)[] = [];
      for (const loaded of fetched) {
        // Older than a save from here that landed since (olderThanOwnSave): the baseline may already hold its
        // edit, so this copy would wipe it. Left out as a failed fetch is; checked with no await before the apply.
        if (!loaded) continue;
        if (olderThanOwnSave(loaded, savedRevOf)) {
          missed.add(loaded.tab.id);
          continue;
        }
        const saved = lastSavedTabsRef.current.find((t) => t.id === loaded.tab.id);
        byId.set(loaded.tab.id, withElementOpsSince(entries, mark, loaded.tab, saved));
        holds.push(loaded.hold);
        revs.set(loaded.tab.id, loaded.rev);
      }
      if (byId.size === 0 && !list) {
        // Every read failed: almost certainly the same outage that broke the socket. What is here stays, as the
        // better copy right now, and the reads are tried again (useResyncRetry).
        return { tabIds: [...missed], list: !scope?.tabIds };
      }
      // Unlike usePerTabLoad's merge, this replaces tabs that already hold
      // content: we know we missed ops, so the server's copy is the base. What
      // was edited here and not yet saved goes back on top of it
      // (rebaseLocalEdits), judged against the baseline before it moves.
      const savedTabs = lastSavedTabsRef.current;
      const savedBefore = new Map(savedTabs.map((t) => [t.id, t] as const));
      // A save from here that nobody answered may be in what was read: it is no one else's change, and the room has not
      // heard of it.
      const unheard: string[] = [];
      for (const read of fetched) {
        const next = read && byId.get(read.tab.id);
        if (!next) continue;
        const was = savedBefore.get(next.id);
        const base = baseWithOwnSaves(was, read.unanswered, read.tab);
        if (!base || base === was) continue;
        savedBefore.set(next.id, base);
        unheard.push(next.id);
      }
      const loaded = loadedTabIdsRef.current;
      const overwrite = (prev: Tab[]): Tab[] =>
        (list ? applyTabList(prev, list, loaded) : prev).map((t) => {
          const next = byId.get(t.id);
          // Keep the local folder: per-design link metadata (docs/specs/006-site/tab-folders.md) owned
          // by the meta path, not the content fetch.
          return next ? { ...next, folder: t.folder, folderColor: t.folderColor } : t;
        });
      // A list that took every saved tab away opens no start over the session, as the op's (room-op-receive.ts).
      if (list) closeStartsOnReplacedTabs(savedTabs, list.tabs, startClosedKeys);
      // The list first, as a peer's `site-meta` op is applied: a tab added or deleted here and not saved yet stays
      // as it is here.
      const taken = (prev: Tab[]) =>
        (list ? applyTabListOnScreen(prev, list, loaded, savedTabs) : prev).map((t) => {
          const next = byId.get(t.id);
          if (!next) return t;
          return {
            ...rebaseLocalEdits(next, t, savedBefore.get(t.id)),
            folder: t.folder,
            folderColor: t.folderColor,
          };
        });
      const [base, theirs] = [[...savedBefore.values()], [...byId.values()]];
      // An undo snapshot keeps its own edits the same way, but for what others changed in an element meanwhile, which is
      // theirs (liveworkspace/docs/specs/011-workbench/undo-with-others.md).
      applyRemoteOp(
        Object.assign(taken, {
          onSnapshot: (prev: Tab[], leave: LeaveAsIs) => {
            const under = peerElements.underSnapshot(taken(prev), prev, base, theirs, leave);
            return sitesUnderSnapshot(under, prev, base, theirs, (what, mine) =>
              leave(theirs, what, mine),
            );
          },
        }),
      );
      // The name as a peer's `site-meta` op sets it, except a rename here not saved yet, which
      // stays on screen while the baseline moves (so the autosave still writes it).
      if (list && list.name !== lastSavedNameRef.current) {
        const savedName = lastSavedNameRef.current;
        setSiteName((shown) => (shown === savedName ? list.name : shown));
        lastSavedNameRef.current = list.name;
      }
      // In the same batch as the content it describes (useChangesetSeen).
      for (const [tabId, rev] of revs) noteChangesetSeen(tabId, rev);
      // Inbound, not a local edit: moving the baseline with it is what keeps
      // the autosave from pushing the swap back up (docs/specs/012-collaboration/collab-race-hardening.md).
      lastSavedTabsRef.current = overwrite(lastSavedTabsRef.current);
      // The next save of each is made over the copy now on screen.
      for (const hold of holds) hold?.();
      for (const tabId of unheard) {
        announceUnheardSave(tabId, revs.get(tabId) ?? 0, roomRef?.current ?? null);
      }
      // Any tab we just refetched successfully is no longer in error.
      setTabLoadErrors((prev) => {
        if (prev.size === 0) return prev;
        const next = new Set(prev);
        for (const id of byId.keys()) next.delete(id);
        return next.size === prev.size ? prev : next;
      });
      return { tabIds: [...missed], list: !scope?.tabIds && !list };
    },
    [
      siteId,
      selfId,
      sessionShareCode,
      tabsRef,
      loadedTabIdsRef,
      applyRemoteOp,
      lastSavedTabsRef,
      setTabLoadErrors,
      noteChangesetSeen,
      savedRevOf,
      setSiteName,
      lastSavedNameRef,
      remoteOpJournalRef,
      roomRef,
    ],
  );
  return useResyncRetry(run, catchUpRef);
}

// The site's stored tab list, through the share link for a visitor. Null when it can't be read: the content refetch
// still runs, and the next resync or reload reads the list again.
async function loadTabList(
  selfId: string,
  siteId: string,
  shareCode: string | null,
): Promise<ResyncTabList | null> {
  try {
    if (shareCode) {
      const shared = await apiLoadShared(shareCode, selfId, siteId);
      return shared && 'site' in shared ? tabListOf(shared.site) : null;
    }
    const siteItem = await apiLoadSite(selfId, siteId);
    return siteItem ? tabListOf(siteItem) : null;
  } catch {
    return null;
  }
}
