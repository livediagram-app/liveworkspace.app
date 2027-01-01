import { useCallback, useEffect, useRef, type MutableRefObject } from 'react';
import type { ChangesetRoomOp } from '@livesites/api-schema';
import type { Tab } from '@livesites/design';
import { apiListChangesets, apiRevertChangeset } from '@/lib/api-client';
import { sideOf } from '@liveworkspace/workbench/lib/away-edits';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { track } from '@/lib/telemetry';
import type { useToast } from '@/hooks/ui/useToast';
import {
  catchUpToasts,
  changesetLandedInView,
  inRoomCatchUp,
  pageHidden,
} from '@liveworkspace/workbench/lib/changeset-unseen';
import { admitChangesetOp, type ChangesetSeen } from '@liveworkspace/workbench/lib/changeset-seen';
import { agentRowName } from '@liveworkspace/workbench/lib/agent-presence-rows';
import {
  changesetToastCopy,
  coalesceChangesetToast,
  undoneCopy,
  type ChangesetToast,
} from './changeset-toast';
import { remoteRoomOp } from './room-op-apply';
import { foldRemoteOpIntoBaseline, type SaveBaselineRefs } from './save-baseline';

// What an editor does with a relayed changeset (docs/specs/024-agents/agent-changesets.md "In the
// editor"; blueprint "The editor"): apply it as a peer's op would be applied, or re-read the tab when
// the relay could not carry it; and raise one toast per burst offering Show and Undo. Undo is a revert, never personal history: applyRemoteOp puts the
// changeset into every undo / redo snapshot too, so Ctrl+Z never takes it back.

export function useChangesetFeed(opts: {
  siteId: string | null;
  selfId: string;
  sessionShareCodeRef: MutableRefObject<string | null>;
  seenRef: MutableRefObject<ChangesetSeen>;
  noteSeen: (tabId: string, rev: number) => void;
  loadedTabIdsRef: MutableRefObject<Set<string>>;
  markTabLoaded: (tabId: string) => void;
  // A peer's op into the present and every undo / redo snapshot (historyApplyRemoteOp), so undo
  // never brings back what the peer changed.
  applyRemoteOp: (apply: (prev: Tab[]) => Tab[]) => void;
  saveBaseline: SaveBaselineRefs;
  countAppliedOp: () => void;
  // Re-reads the named tabs from D1 in place (useRoomResync), moving the seen revision with them.
  refetchTabs: (scope: { tabIds: string[] }) => Promise<void>;
  // Brings the named elements of a tab into view (switching to the tab first when needed).
  revealInView: (tabId: string, ids: readonly string[]) => void;
  // The tab in view: a changeset that lands on it while the page is visible gets no toast.
  activeTabId: string | null;
  toast: ReturnType<typeof useToast>;
  // Whether this session may revert (the api's edit gate): a Viewer or Participant gets Show alone.
  canUndo: boolean;
}) {
  const {
    siteId,
    selfId,
    sessionShareCodeRef,
    seenRef,
    noteSeen,
    loadedTabIdsRef,
    markTabLoaded,
    applyRemoteOp,
    saveBaseline,
    countAppliedOp,
    refetchTabs,
    revealInView,
    activeTabId,
    toast,
    canUndo,
  } = opts;
  const toastsRef = useRef(new Map<string, ChangesetToast>());
  // Changesets this editor is undoing: the reverts they relay back raise no toast of their own.
  const undoingRef = useRef(new Set<string>());
  // The latest props, for the toast's buttons, which outlive the render that made them.
  const latest = useRef({ siteId, selfId, toast, revealInView, canUndo, activeTabId });
  useEffect(() => {
    latest.current = { siteId, selfId, toast, revealInView, canUndo, activeTabId };
  }, [siteId, selfId, toast, revealInView, canUndo, activeTabId]);

  // Another site starts clean.
  useEffect(() => {
    toastsRef.current.clear();
    undoingRef.current.clear();
  }, [siteId]);

  // The toast and its buttons, built once over refs on the first changeset, so they never go stale.
  const toastActionsRef = useRef<ReturnType<typeof changesetToastActions> | null>(null);

  const receiveChangeset = useCallback(
    (op: ChangesetRoomOp) => {
      const decision = admitChangesetOp(seenRef.current, op, loadedTabIdsRef.current);
      debugLog('[changeset] received', { rev: op.rev, decision });
      if (decision === 'skip') return;
      // Applied as a peer's op, to the tabs on screen and to the save baseline alike
      // (docs/specs/012-collaboration/collab-race-hardening.md), in one batch with the seen revision
      // so a save never claims it before its content is on screen (useChangesetSeen).
      applyRemoteOp(remoteRoomOp(op, saveBaseline.tabs.current, sideOf()));
      foldRemoteOpIntoBaseline(saveBaseline, op);
      countAppliedOp();
      if (op.tab && !loadedTabIdsRef.current.has(op.tabId)) markTabLoaded(op.tabId);
      if (decision === 'apply') noteSeen(op.tabId, op.rev);
      if (decision !== 'apply') {
        debugLog('[changeset] gap-refetch', {
          prevRev: op.prevRev,
          seen: seenRef.current.get(op.tabId) ?? null,
        });
        void refetchTabs({ tabIds: [op.tabId] });
      }
      if (op.revertOf && undoingRef.current.has(op.revertOf)) return;
      // Seen as it landed (the tab in view, the page visible, live): no toast
      // (agent-changesets.md "In the editor"). Decided once, here, per changeset.
      if (
        changesetLandedInView({
          tabId: op.tabId,
          activeTabId: latest.current.activeTabId,
          hidden: pageHidden(),
          catchUp: inRoomCatchUp(),
        })
      )
        return;
      const entry = coalesceChangesetToast(toastsRef.current, op, Date.now());
      toastsRef.current.set(entry.key, entry);
      toastActionsRef.current ??= changesetToastActions({
        latest,
        toastsRef,
        undoingRef,
        sessionShareCodeRef,
      });
      toastActionsRef.current.show(entry);
    },
    [
      seenRef,
      loadedTabIdsRef,
      applyRemoteOp,
      saveBaseline,
      countAppliedOp,
      markTabLoaded,
      noteSeen,
      refetchTabs,
      sessionShareCodeRef,
    ],
  );

  // On joining the room: a changeset that landed between the tab load and the join was relayed
  // before this editor was there to hear it (a first join replays no log). The newest changesets
  // name any loaded tab this editor is behind on; those are re-read in place. Also covers a relay
  // that never reached the room. It raises its author's toast, since nobody saw it land.
  const checkSinceLoad = useCallback(async () => {
    const { siteId: id, selfId: self } = latest.current;
    if (!id) return;
    try {
      const listed = await apiListChangesets(self, id, sessionShareCodeRef.current);
      const newest = new Map<string, number>();
      for (const c of listed) newest.set(c.tabId, Math.max(newest.get(c.tabId) ?? 0, c.rev));
      // Made since this page loaded and never seen landing: each author's toast, with Undo
      // (agent-changesets.md "In the editor"), read before the re-read moves the seen revisions.
      const missed = catchUpToasts(
        listed,
        (tabId, rev) =>
          loadedTabIdsRef.current.has(tabId) && rev > (seenRef.current.get(tabId) ?? 0),
        undoingRef.current,
        agentRowName,
      );
      for (const entry of missed) {
        toastsRef.current.set(entry.key, entry);
        toastActionsRef.current ??= changesetToastActions({
          latest,
          toastsRef,
          undoingRef,
          sessionShareCodeRef,
        });
        toastActionsRef.current.show(entry);
      }
      const behind = [...newest]
        .filter(
          ([tabId, rev]) =>
            loadedTabIdsRef.current.has(tabId) && rev > (seenRef.current.get(tabId) ?? 0),
        )
        .map(([tabId]) => tabId);
      if (behind.length === 0) return;
      debugLog('[changeset] join-refetch', { tabs: behind.length });
      await refetchTabs({ tabIds: behind });
    } catch (err) {
      console.warn('[changeset] join-check-failed', { error: String(err) });
    }
  }, [sessionShareCodeRef, loadedTabIdsRef, seenRef, refetchTabs]);

  return { receiveChangeset, checkSinceLoad };
}

type ToastRefs = {
  latest: MutableRefObject<{
    siteId: string | null;
    selfId: string;
    toast: ReturnType<typeof useToast>;
    revealInView: (tabId: string, ids: readonly string[]) => void;
    canUndo: boolean;
    activeTabId: string | null;
  }>;
  toastsRef: MutableRefObject<Map<string, ChangesetToast>>;
  undoingRef: MutableRefObject<Set<string>>;
  sessionShareCodeRef: MutableRefObject<string | null>;
};

// The toast of one burst (blueprint "Presentation and UX"): "Webber changed 3 elements: add payment
// service" with Show and Undo. Undo reverts each of its changesets newest first, the buttons
// disabled meanwhile, then reads "Undid Webber's change" (or how many were kept).
function changesetToastActions(refs: ToastRefs) {
  const show = (entry: ChangesetToast, busy = false) => {
    refs.latest.current.toast.action({
      key: entry.key,
      message: changesetToastCopy(entry),
      actions: [
        // A catch-up toast does not know what it touched: nothing to bring into view.
        ...(entry.touched.length === 0
          ? []
          : [
              {
                label: 'Show',
                ariaLabel: `Show ${entry.name}'s changes`,
                disabled: busy,
                onSelect: () => {
                  track('Agent', 'Opened', 'Toast');
                  refs.latest.current.revealInView(entry.tabId, entry.touched);
                },
              },
            ]),
        // The api refuses a revert to a session that can't edit: no button that can only fail.
        ...(refs.latest.current.canUndo
          ? [
              {
                label: 'Undo',
                ariaLabel: `Undo ${entry.name}'s changes`,
                disabled: busy,
                onSelect: () => void undo(entry),
              },
            ]
          : []),
      ],
    });
  };
  const undo = async (entry: ChangesetToast) => {
    const { siteId, selfId, toast } = refs.latest.current;
    if (!siteId) return;
    show(entry, true);
    for (const id of entry.changesetIds) refs.undoingRef.current.add(id);
    try {
      let kept = 0;
      // Newest first, so each revert meets the tab its successors left.
      for (const id of [...entry.changesetIds].reverse()) {
        const answer = await apiRevertChangeset(
          selfId,
          siteId,
          id,
          refs.sessionShareCodeRef.current,
        );
        kept += answer.kept.length;
      }
      refs.toastsRef.current.delete(entry.key);
      toast.action({ key: entry.key, message: undoneCopy(entry.name, kept), actions: [] });
    } catch (err) {
      const status = err instanceof Error && 'status' in err ? err.status : null;
      console.warn('[changeset] undo-failed', {
        status: typeof status === 'number' ? status : null,
      });
      show(entry);
      toast.error(`Could not undo ${entry.name}'s change`);
    }
  };
  return { show, undo };
}
