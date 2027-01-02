import { readSavedTab } from '@liveworkspace/workbench/lib/api/tab-saved';
import { parseViewport } from '@liveworkspace/api-schema/viewport';
import { explorerHref } from '@liveworkspace/workbench/lib/explorer-href';
import { setRemoteBesideTab } from '@liveworkspace/workbench/lib/split-presence';
import type { RoomHandlers } from '@/lib/api-client';
import type { PresenceCoalescer } from '@liveworkspace/workbench/lib/presence-coalescer';
import { applyRoomOpToTabs, remoteRoomOp, remoteTabOp } from './room-op-apply';
import { keepUnsavedTabChanges } from '@liveworkspace/workbench/lib/meta-keep-local';
import { foldRemoteOpIntoBaseline } from './save-baseline';
import { isSupersededByOwnWrite } from '@liveworkspace/workbench/lib/own-element-writes';
import { closeStartsOnReplacedTabs } from '@liveworkspace/workbench/components/start/replaced-tab-starts';
import { startClosedKeys } from '@/components/start/start-closed-key';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { sideOf } from '@liveworkspace/workbench/lib/away-edits';
import { isTabWriteHeld, peerOpBeforeOwnWrite } from '@liveworkspace/workbench/lib/own-writes';
import { shareLinkOpEffect } from '@liveworkspace/workbench/lib/share-link-ops';
import type { RoomConnectionOptions } from './useRoomConnection.types';

type RoomOpFrom = Parameters<NonNullable<RoomHandlers['onOp']>>[0];
type RoomOp = Parameters<NonNullable<RoomHandlers['onOp']>>[1];

// One op from the room, already checked and migrated, applied to the page (useRoomConnection's onOp): the incoming
// half of the room's vocabulary (room-op-vocabulary.test.ts reads its `op.kind` chain). Split out of
// useRoomConnection.ts; it runs inside that hook's effect event, so `opts` is always the current props.
export function receiveRoomOp(
  from: RoomOpFrom,
  op: RoomOp,
  presence: PresenceCoalescer,
  opts: RoomConnectionOptions,
): void {
  const {
    markSeen,
    saveBaseline,
    ownWrites,
    countAppliedOp,
    sessionShareCodeRef,
    applyRemoteOp,
    loadedTabIdsRef,
    markTabLoaded,
    setRemoteTabFocus,
    setRemoteViewports,
    setSiteName,
    receiveSiteTrashed,
    receiveChangeset,
    receiveTabSaved,
  } = opts;
  // Any op from a peer counts as "they're still here". Bumps
  // the idle timer used by the away/offline status
  // derivation. Cursor packets are the most frequent so this
  // doubles as a perfectly fine activity heartbeat.
  markSeen(from);
  if (
    op.kind === 'tab' ||
    op.kind === 'el' ||
    op.kind === 'el-delta' ||
    op.kind === 'tab-meta' ||
    op.kind === 'site-meta'
  ) {
    // A site change from a peer: a whole tab, one element (docs/specs/012-collaboration/realtime-conflict-resolution.md),
    // one tick / comment (docs/specs/012-collaboration/collab-race-hardening.md),
    // non-element tab fields, or the site's name
    // and tab list. One pure function applies each (room-op-apply.ts),
    // to the tabs on screen AND to the autosave's baseline, so the
    // change is known to be the peer's and is never saved or broadcast
    // back as if it were ours (docs/specs/012-collaboration/collab-race-hardening.md).
    if (op.kind === 'site-meta') setSiteName(op.name);
    // A tab not fetched yet is a placeholder: an element added to it would make it look edited, so
    // its fetch would be thrown away and the next save would write the placeholder over the real
    // tab. Its fetch brings the element. A whole tab from a peer is its content: loaded.
    if (op.kind === 'el' && !loadedTabIdsRef.current.has(op.tabId)) return;
    if (op.kind === 'tab') markTabLoaded(op.tabId);
    // Ordered before our own pending write of the same element, which replaces it on every screen. What it changed
    // goes beside what we wrote, here alone, and the next save gives everyone both
    // (realtime-conflict-resolution.md "Same-element edits converge"). Edited here while the room was
    // gone, theirs stands where both changed the same (away-edits.ts).
    const side = sideOf();
    if (ownWrites && isSupersededByOwnWrite(ownWrites, op)) {
      const ours = peerOpBeforeOwnWrite(ownWrites, saveBaseline.tabs.current, op, (tabs) =>
        applyRoomOpToTabs(tabs, op),
      );
      debugLog('[room] peer update ordered before our pending write', { kept: ours !== null });
      if (ours) applyRemoteOp(remoteRoomOp(op, ours.before, side));
      if (ours && !ours.written) {
        foldRemoteOpIntoBaseline(saveBaseline, op, true);
        countAppliedOp();
      }
      return;
    }
    // A peer's tab list keeps what this editor has not saved yet: a tab added here, one deleted here
    // (keepUnsavedTabChanges), judged against the baseline as it was before the list arrived.
    // And a peer's whole tab (a paste or a tidy of many elements) keeps what was edited on it here and not saved.
    const savedBefore = saveBaseline.tabs.current;
    // A list that took every saved tab away (a connected tab whose file went to the Trash, leaving an empty Tab 1)
    // opens no start over the session (replaced-tab-starts.ts).
    if (op.kind === 'site-meta') closeStartsOnReplacedTabs(savedBefore, op.tabs, startClosedKeys);
    // The undo snapshots take the op when one is restored, a run of element ops together (remoteRoomOp).
    applyRemoteOp(
      op.kind === 'site-meta'
        ? (prev) => keepUnsavedTabChanges(prev, applyRoomOpToTabs(prev, op), savedBefore)
        : op.kind === 'tab'
          ? remoteTabOp(op, savedBefore, side)
          : remoteRoomOp(op, savedBefore, side),
    );
    foldRemoteOpIntoBaseline(saveBaseline, op);
    // In the same batch as the tabs update, so the render that shows the op also counts it.
    countAppliedOp();
  } else if (op.kind === 'cursor') {
    // Coalesced: buffered and committed once per animation frame
    // (see createPresenceCoalescer). Cursor
    // packets arrive at up to 30 Hz PER PEER, and a setState per
    // packet re-rendered the whole editor tree per message.
    presence.cursor(
      from,
      op.x !== null && op.y !== null ? { tabId: op.tabId, x: op.x, y: op.y } : null,
    );
  } else if (op.kind === 'viewport') {
    // Latest-wins per peer: a camera has one position.
    // Applied straight through rather than batched with the presence
    // flush, a follower's view should track the presenter's hand, and a
    // 10 Hz stream needs no coalescing.
    // Checked here too (a room from before the gate checked it relays any): a malformed camera is dropped
    // rather than sending a follower's canvas to a blank view.
    const seen = parseViewport(op);
    if (seen) {
      setRemoteViewports((prev) => {
        const next = new Map(prev);
        next.set(from, { tabId: seen.tabId, pan: seen.pan, zoom: seen.zoom, size: seen.size });
        return next;
      });
    }
  } else if (op.kind === 'tab-focus') {
    setRemoteTabFocus((prev) => {
      const next = new Map(prev);
      next.set(from, op.tabId);
      return next;
    });
    // Their other pane, side by side (docs/specs/007-editor/split-view.md "Presence").
    setRemoteBesideTab(from, op.besideTabId);
  } else if (op.kind === 'share-revoked' || op.kind === 'share-rescoped') {
    // The owner revoked or rescoped a share link (share-link-ops.ts).
    // A session hydrated with that exact code leaves the editor on a
    // revoke and reloads into the new scope on a rescope; the room
    // closes its socket either way. Everyone else keeps their session.
    const effect = shareLinkOpEffect(op, from, sessionShareCodeRef.current);
    if (effect === 'leave') {
      // The Explorer says why we arrived (lib/access-notice.ts), rather than landing without a word.
      // The note rides in the address: the Explorer is on liveworkspace.app, another origin.
      window.location.assign(explorerHref('', '?ended=revoked'));
    } else if (effect === 'reload') window.location.reload();
  } else if (op.kind === 'tab-saved') {
    // A peer's save landed (docs/specs/006-site/delta-saves.md "A peer's save moves the base copy"): its element
    // ops came first and are in the baseline, so the baseline's tab is what it stored unless something else differs.
    // A save too large to relay (delta-saves.md "A save too large to relay"): its ops never came, so the tab is read
    // again in place, for every role, what was edited here and not saved yet going back on top.
    if (op.refetch === true) {
      readSavedTab(op.tabId, loadedTabIdsRef.current.has(op.tabId), opts.resyncFromServer);
      return;
    }
    // A tab not loaded here has no baseline to prove.
    if (!loadedTabIdsRef.current.has(op.tabId)) return;
    const tab = saveBaseline.tabs.current.find((t) => t.id === op.tabId);
    // Not while a save from here is going out: it was made over the copy before (own-writes.ts).
    if (tab && !(ownWrites && isTabWriteHeld(ownWrites, op.tabId)))
      receiveTabSaved?.(tab, op.rev, op.digest);
  } else if (op.kind === 'changeset') {
    // An agent's changeset, applied, outlined and toasted by useChangesetFeed. System-only, like
    // the share ops: the room refuses one from a client socket.
    if (from === 'system') receiveChangeset(op);
  } else if (
    op.kind === 'select' ||
    op.kind === 'laser' ||
    op.kind === 'drag-preview' ||
    op.kind === 'component'
  ) {
    // The room still relays these, but a site draws no elements: none to badge or drag, no laser pen, no components.
  } else if (op.kind === 'site-trashed') {
    // The site went to the Trash. System-only, like the share ops:
    // the room refuses it from a client socket.
    if (from === 'system') receiveSiteTrashed();
  }
}
