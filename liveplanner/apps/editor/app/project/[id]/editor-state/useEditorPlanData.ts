import { planCursorSpace } from '@/lib/plan-cursors';
import { usePeerEditReveals } from '@liveworkspace/workbench/hooks/collab/usePeerEditReveals';
import { cardWriteMarks, cellWriteMarks } from '@/lib/peer-write-marks';
import { elementBounds } from '@liveplanner/project';
import { isPeerDragging } from '@/hooks/collab/peer-drag-previews';
import { noteStatusWrite } from '@/lib/write-up-trigger';
import { useOpenFilePutAway } from '@liveworkspace/workbench/hooks/persistence/useOpenFilePutAway';
import { usePlanPresence } from '@/hooks/plan/usePlanPresence';
import { usePlanItems } from '@/hooks/plan/usePlanItems';
import { usePlanCopyFollow } from '../usePlanCopyFollow';
import {
  type PullRequestStatusesSlice,
  usePullRequestStatuses,
} from '@/hooks/plan/usePullRequestStatuses';
import { type CardThreads, useCardThreads } from '@/hooks/plan/useCardThreads';
import { usePlanTabSweep } from '@/hooks/plan/usePlanTabSweep';
import { useItemTypes } from '@/hooks/plan/useItemTypes';
import { usePlanDefaultTool } from '@/hooks/editor/usePlanDefaultTool';
import { signalReconnect } from '@/lib/offline-queue/reconnect';
import { type SheetsBridge, useSheetsBridge } from '@/hooks/sheets/useSheetsBridge';
import { tabNamedForSheet } from '@/lib/tab-named-plan';
import { useEffect, useMemo, useRef } from 'react';
import { type Element, type Tab, voteHidesCursors } from '@liveplanner/project';
import type { ItemTypeDef } from '@liveplanner/items';
import { useCommentMentions } from '@/hooks/collab/useCommentMentions';
import { useAddCustomColour } from '@liveworkspace/workbench/hooks/editor/useAddCustomColour';
import { useEditorBroadcast } from '@/hooks/collab/useEditorBroadcast';
import { useCommentReactionScope } from '@/hooks/collab/useCommentReactionScope';
import { useTokenTeams } from '@/lib/explorer-host';
import { usePerTabLoad } from '../usePerTabLoad';
import { useRoomConnection } from '../useRoomConnection';
import { useRoomFullNotice } from '../useRoomFullNotice';
import { usePresenceBroadcast } from '../usePresenceBroadcast';
import { useAssignRef } from '@liveworkspace/workbench/hooks/ui/useLatest';
import {
  useTabDrafts,
  type TabDraftDoors,
} from '@liveworkspace/workbench/hooks/persistence/useTabDrafts';
import { serialiseElements } from '@/lib/clipboard-payload';
import {
  apiAdoptPeerSave,
  apiDiscardDraft,
  apiTakeDraftReplay,
  onTabDraft,
} from '@/lib/api-client';
import { useDragPreviewBroadcast } from '@/hooks/collab/useDragPreviewBroadcast';
import type { EditorEnvSlice } from './useEditorEnv';
import type { EditorSelectionSlice } from './useEditorSelection';
import type { EditorProjectSlice } from './useEditorProject';
import type { EditorDialogsSlice } from './useEditorDialogs';
import type { EditorCollaborationSlice } from './useEditorCollaboration';
import type { EditorPersistenceSlice } from './useEditorPersistence';
import { useSharedSpace } from '@liveworkspace/workbench/hooks/collab/useSharedSpace';

// This editor's tab calls' draft doors, for the shared drafts hook (read when called).
const TAB_DRAFT_DOORS: TabDraftDoors<Tab> = {
  takeReplay: (...args) => apiTakeDraftReplay(...args),
  discard: (...args) => apiDiscardDraft(...args),
  onDraft: (listener) => onTabDraft(listener),
};

// A slice of the editor's state, composed by useEditorState in a fixed order (docs/development/architecture.md
// "The editor's shape"). It takes the slices composed before it and returns what the slices after it, and the
// view (editor-view.ts), read. Its hooks run in the order they did in the one hook this was split from, so the
// effects keep their order.
//
// The plan's data and its room: cards, card threads, card types, card presence and the sheets bridge, the room
// connection that carries them, presence broadcast, the per-tab load, teams and mentions, the active tab, and the
// cursor and drag broadcasts.
export function useEditorPlanData(
  env: EditorEnvSlice,
  selectionSlice: EditorSelectionSlice,
  projectSlice: EditorProjectSlice,
  dialogsSlice: EditorDialogsSlice,
  collaborationSlice: EditorCollaborationSlice,
  persistenceSlice: EditorPersistenceSlice,
) {
  const { accountUserId, embedMode, surface, workbench, workbenchMode } = env;
  const { activeId, selectionStore, sessionTabScope, setActiveId, setSelectedId } = selectionSlice;
  const {
    applyRemoteOp,
    countAppliedOp,
    hydrated,
    itemUndo,
    lastSavedNameRef,
    lastSavedTabsRef,
    loadedTabIds,
    loadedTabIdsRef,
    markTabLoaded,
    ownWrites,
    projectId,
    remoteOpJournalRef,
    selfParticipant,
    setLoadedTabIds,
    setSelfParticipant,
    setTabLoadErrors,
    tabLoadRetryNonce,
    tabs,
    tickTabs,
    voteSelfId,
    warmPlan,
  } = projectSlice;
  const { canvasTool, setCanvasTool } = dialogsSlice;
  const {
    applyElementDelta,
    canEdit,
    lastSeenRef,
    linkedActionsRef,
    livePresence,
    markSeen,
    mentionNotifyRef,
    participant,
    projectItemTypes,
    projectShareable,
    projectTeamId,
    projectTrashed,
    realtime,
    roomRef,
    sessionShareCode,
    sessionShareCodeRef,
    setLiveAgents,
    setLivePresence,
    setProjectItemTypes,
    setProjectName,
    setFollowerIds,
    setRemoteCursors,
    setRemoteSelections,
    setRemoteTabFocus,
    setRemoteViewports,
    toast,
  } = collaborationSlice;
  const { changesetFeed, resyncFromServer, selfParticipantRef, tabsRef } = persistenceSlice;
  // Realtime room: WebSocket per shared project (presence + ops). See
  // useRoomConnection.
  // The project's items (docs/specs/026-plan/items.md): what Plan boards and Plan cards draw, read from the first
  // load, every tab being in Plan.
  const planItems = usePlanItems({
    projectId,
    ready: hydrated,
    // A warm open's kept cards, shown until the first load (offline-mode.md "Warm open of a cloud project").
    warm: warmPlan?.cards ?? null,
    ownerId: selfParticipant.id,
    name: selfParticipant.name,
    color: selfParticipant.color,
    shareCode: sessionShareCode,
    tabScope: sessionTabScope,
    // Which of this session's card writes may wait for the connection (offline-changes.md "Roles").
    level: participant.can.level,
    pushUndo: itemUndo.push,
    // A new card closed untouched leaves no step (docs/specs/026-plan/plan-board.md "A card just made opens at once").
    dropUndo: itemUndo.drop,
    onError: (message) => toast.error(message),
    // An undo of a card's delete puts it back on its threads (docs/specs/026-plan/items.md "Cards coming and going").
    threadsOf: (itemId) => cardThreadsRef.current?.threadsOf(itemId) ?? [],
    onRead: (list) => pullRequestsRef.current?.read(list),
    // A refused field is named as its card shows it (docs/specs/026-plan/items.md "Limits").
    typesOf: () => itemTypesRef.current,
    onOwnWrite: (write, before) => {
      linkedActionsRef.current?.noteOwnWrite(write, before);
      // Write It Up's watch (lib/write-up-trigger): the cards this person moved, noted in O(1), read when idle.
      noteStatusWrite(write);
      // A card deleted, or put back, changes the threads it was on: read them again once it has landed.
      // A merge adds the merged-away card's threads to the kept card (items.md "Merging cards").
      if (
        write.kind === 'delete' ||
        write.kind === 'create' ||
        (write.kind === 'patches' && write.merge)
      )
        cardThreadsRef.current?.refetch();
    },
  });
  // The states of the pull requests the cards link (docs/specs/026-plan/github-pull-requests.md "Pull request state on
  // cards"), from each items read and the room.
  const pullRequestsRef = useRef<PullRequestStatusesSlice | null>(null);
  // The card types, for a refusal's toast to name a field (set once useItemTypes below has them).
  const itemTypesRef = useRef<readonly ItemTypeDef[]>([]);
  // The plan's card comment threads (docs/specs/026-plan/items.md "Comments"), read once its cards are.
  const cardThreadsRef = useRef<CardThreads | null>(null);
  const cardThreads = useCardThreads({
    projectId,
    // A Community visitor's link is refused every thread door (docs/specs/025-community/community.md), so it asks none.
    ready: planItems.status === 'ready' && realtime.sessionCommunity === null,
    ownerId: selfParticipant.id,
    self: planItems.self,
    shareCode: sessionShareCode,
    tabScope: sessionTabScope,
    onError: (message) => toast.error(message),
    // A thread comment's mentions reach people as a canvas comment's do (docs/specs/026-plan/items.md "Comments").
    onMentioned: (text, mentions, itemId, commentId) =>
      mentionNotifyRef.current(text, mentions, itemId, commentId),
  });
  useAssignRef(cardThreadsRef, cardThreads);

  // The project's item types (docs/specs/026-plan/item-types.md): what cards, panels and the palette's
  // Cards category draw from, and the Card Types panel changes.
  const itemTypes = useItemTypes({
    projectId,
    ownerId: selfParticipant.id,
    shareCode: sessionShareCode,
    stored: projectItemTypes,
    setStored: setProjectItemTypes,
    pushUndo: itemUndo.push,
    onError: (message) => toast.error(message),
  });
  useAssignRef(itemTypesRef, itemTypes.types);
  const pullRequests = usePullRequestStatuses({
    items: planItems.items,
    types: itemTypes.types,
    refetch: planItems.refetch,
  });
  useAssignRef(pullRequestsRef, pullRequests);

  // Whose hands are on which Plan card (docs/specs/026-plan/plan-board.md): sent and heard through the room.
  const planPresence = usePlanPresence({
    activeTabId: activeId,
    peers: livePresence,
    send: (op) => roomRef.current?.send({ kind: 'op', op }),
  });

  // The sheet store's bridge (docs/specs/029-sheets/sheet-store.md "Live for everyone"): the room's sheet ops reach
  // the lazily loaded sheet chunk through it, once a Sheet is drawn.
  const sheetsCommitRef = useRef<((map: (els: Element[]) => Element[]) => void) | null>(null);
  const sheetsPlaceRef = useRef<SheetsBridge['placeElement'] | null>(null);
  // The last seen copy keeps the cards, the first tab's sheets and a Dashboard's shown tabs (offline-mode.md "Warm open
  // of a cloud project").
  const planCopy = usePlanCopyFollow({
    reader: selfParticipant.id,
    projectId,
    following: hydrated && realtime.projectServerStored && !embedMode && !workbenchMode,
    // The warm store is the copy's own: only what a load read is followed back.
    loaded: hydrated && planItems.status === 'ready' && planItems.store !== warmPlan?.cards,
    store: planItems.store,
    practiceCount: planItems.practiceIds.size,
    tabs,
    loadedTabIds,
    tabScope: sessionTabScope,
  });
  const sheets = useSheetsBridge({
    projectId: projectId ?? '',
    warm: warmPlan?.sheets ?? null,
    onTabRead: planCopy.onSheetsRead,
    ownerId: selfParticipant.id,
    shareCode: sessionShareCode,
    tabScope: sessionTabScope,
    self: planItems.self,
    // A Participant writes cells; only an Editor shapes the Sheet (docs/specs/013-workspace/share-roles.md).
    canEdit: participant.can.sheetCells,
    canShape: canEdit,
    peers: livePresence,
    pushUndo: itemUndo.push,
    toast: (message) => toast.error(message),
    notify: (message) => toast.info(message),
    send: (op) => roomRef.current?.send({ kind: 'op', op }),
    activeTabId: activeId,
    // `commit`, `undo` and `redo` are declared further down; read at call time.
    commitElements: (map) => sheetsCommitRef.current?.(map),
    placeElement: (at, make, opts) => sheetsPlaceRef.current?.(at, make, opts),
    tickElements: (map) =>
      tickTabs((ts) =>
        ts.map((t) => (t.id === activeId ? { ...t, elements: map(t.elements) } : t)),
      ),
    selectElement: (id) => setSelectedId(id),
    // Quietly (the sheet's own undo holds the rename): a Sheet tab follows its sheet's title.
    sheetRetitled: (sheetId, title) =>
      tickTabs((ts) => {
        const next = ts.map((t) => tabNamedForSheet(t, sheetId, title));
        return next.every((t, i) => t === ts[i]) ? ts : next;
      }),
  });

  const roomFullNotice = useRoomFullNotice(toast.warning);
  // Bring Focus (docs/specs/012-collaboration/bring-focus.md): a peer's invitation, handed to the viewport slice,
  // composed after the room (useEditorViewport assigns it).
  const receiveFocusRef = useRef<
    | ((
        from: string,
        tabId: string,
        at: { x: number; y: number },
        target: string | undefined,
      ) => void)
    | null
  >(null);
  // The card lock (docs/specs/012-collaboration/README.md "The card lock"): an Editor freed our hold on a card, handed
  // to the plan slice, composed after the room (useEditorPlan assigns it).
  const receiveCardReleasedRef = useRef<((msg: { itemId: string; by: string }) => void) | null>(
    null,
  );
  // A person's edit, revealed where it lands (liveworkspace/docs/specs/011-workbench/peer-activity.md), in the store
  // the changeset outlines use.
  const peerEdits = usePeerEditReveals({
    store: changesetFeed.reveals,
    readBox: (tabId, id) => {
      const tab = tabsRef.current.find((t) => t.id === tabId);
      const el = tab?.elements.find((e) => e.id === id);
      return tab && el ? elementBounds(el, tab.elements) : null;
    },
    isDragging: isPeerDragging,
  });
  // Shown inside another page: a share link's embed, a live embed's frame, or the Inbox's card page.
  const embed = embedMode || surface === 'inbox-card';
  // Archived or deleted elsewhere while open (liveworkspace one-explorer.md "Archived from elsewhere while open"): an
  // embed stays and says the file isn't available; the full editor leaves for the Explorer, or shows its deleted card.
  const putAway = useOpenFilePutAway({
    app: 'liveplanner',
    embed,
    trashed: projectTrashed.trashed,
  });
  useRoomConnection({
    preRoomOutbox: realtime.preRoomOutbox,
    onAdderKey: participant.setAdderKey,
    onRoomFull: roomFullNotice.noticeFull,
    // Archived from anywhere (liveworkspace one-explorer.md "Archived from elsewhere while open"): whoever is in its
    // space leaves for the Explorer's archived toast, anyone else for the Explorer saying it was archived.
    onItemArchived: () => {
      if (projectId)
        putAway.archivedElsewhere(
          { id: projectId, title: lastSavedNameRef.current || null },
          realtime.isOwner || (projectTeamId !== null && sessionShareCode === null),
        );
    },
    hydrated,
    projectId,
    projectServerStored: realtime.projectServerStored,
    // A workbench session that ended stops the room (blueprint "The workbench page" step 6).
    // A Community visitor never joins the room: no cursors, no presence (docs/specs/025-community/community.md).
    // A file put away under an embed leaves its room for good.
    enabled: realtime.sessionCommunity === null && !workbench?.ended && !putAway.unavailable,
    embed: embedMode,
    onWorkbenchEnded: workbench ? () => workbench.end('revoked') : undefined,
    projectTeamId,
    selfParticipant,
    sessionShareCode,
    lastSeenRef,
    markSeen,
    selfParticipantRef,
    saveBaseline: { tabs: lastSavedTabsRef, name: lastSavedNameRef, journal: remoteOpJournalRef },
    ownWrites,
    countAppliedOp,
    sessionShareCodeRef,
    roomRef,
    applyRemoteOp,
    loadedTabIdsRef,
    markTabLoaded,
    setLivePresence,
    setLiveAgents,
    setRemoteSelections,
    setRemoteCursors,
    setRemoteTabFocus,
    setRemoteViewports,
    setFollowerIds,
    setProjectName,
    setSelfParticipant,
    receiveProjectTrashed: () => projectTrashed.setProjectTrashed(true),
    resyncFromServer: async (scope) => {
      // Joining reads these for itself (onRoomJoined), and one tab read again says nothing of them.
      if (!scope?.joined && !scope?.tabIds) {
        planItems.refetch();
        cardThreads.refetch();
        sheets.resync();
      }
      await resyncFromServer(scope);
    },
    receiveChangeset: changesetFeed.receiveChangeset,
    receivePeerEdit: peerEdits.receivePeerEdit,
    receivePeers: peerEdits.setPeers,
    // A peer's landed save moves this Editor's delta base copy, when its baseline proves to hold what was stored
    // (docs/specs/006-project/delta-saves.md "A peer's save moves the base copy"). Nobody else saves deltas.
    receiveTabSaved: (tab, rev, digest) => {
      if (!projectId || !canEdit || participant.participating) return;
      void apiAdoptPeerSave(projectId, tab, rev, digest);
    },
    receiveItems: (op) => {
      // A person's card write, ringed on the board (peer-activity.md "Off the canvas").
      const marks = cardWriteMarks(op, planItems.self?.id);
      if (marks) peerEdits.receiveWrite(marks.by, marks.tabId, marks.items);
      planItems.receive(op);
    },
    receiveThreads: cardThreads.receive,
    receivePullRequests: pullRequests.receive,
    receiveItemTypes: itemTypes.receive,
    receivePlanPresence: planPresence.receive,
    receiveCardReleased: (msg) => receiveCardReleasedRef.current?.(msg),
    receiveFocusHere: (from, tabId, at, target) =>
      receiveFocusRef.current?.(from, tabId, at, target),
    receiveSheets: (op) => {
      // A person's cell write, washed over the cells it touched.
      const marks = cellWriteMarks(op, planItems.self?.id);
      if (marks) peerEdits.receiveWrite(marks.by, marks.tabId, marks.items);
      sheets.receiveSheets(op);
    },
    receiveSheetPresence: sheets.receiveSheetPresence,
    onRoomJoined: () => {
      roomFullNotice.joined();
      void changesetFeed.checkSinceLoad();
      planItems.refetch();
      cardThreads.refetch();
      sheets.resync();
      sheets.reannounce();
      // Changes that waited for the connection go now (docs/specs/007-editor/offline-changes.md "Sending them").
      signalReconnect();
      // A rejoined connection has a new presence id, which carries no hold until it is said again.
      planPresence.reannounce();
    },
  });

  // This browser's drafts of unsaved changes: one a load put back goes on screen and saves, one overtaken is said
  // (docs/specs/006-project/delta-saves.md "Drafts of unsaved changes").
  useTabDrafts({
    drafts: TAB_DRAFT_DOORS,
    hydrated,
    itemId: projectId,
    selfId: selfParticipant.id,
    mayEdit: canEdit && !participant.participating,
    tabsRef,
    lastSavedTabsRef,
    loadedTabIds,
    applyLoaded: applyRemoteOp,
    toast,
    copyOf: serialiseElements,
  });

  // Broadcast local selection + active-tab focus to peers (presence
  // indicators + TabBar avatars). See usePresenceBroadcast. An element we let go of stays held while our change to it
  // has not landed (@liveworkspace/workbench/lib/selection-write-hold): one stable object, read when used.
  const presenceWriting = useMemo(
    () => ({ tabs: tabsRef, baseline: lastSavedTabsRef, writes: ownWrites }),
    [tabsRef, lastSavedTabsRef, ownWrites],
  );
  usePresenceBroadcast({
    hydrated,
    projectId,
    projectServerStored: realtime.projectServerStored,
    selection: selectionStore,
    activeId,
    roomRef,
    writing: presenceWriting,
  });

  // Lazy fetch the active tab's full payload on first open, plus the
  // search panel's load-everything prefetch. See usePerTabLoad.
  const { loadAllTabs } = usePerTabLoad({
    hydrated,
    projectId,
    activeId,
    selfId: selfParticipant.id,
    sessionShareCode,
    sessionTabScope,
    tabsRef,
    loadedTabIdsRef,
    setLoadedTabIds,
    setTabLoadErrors,
    retryNonce: tabLoadRetryNonce,
    lastSavedTabsRef,
    applyLoaded: applyRemoteOp,
    noteChangesetSeen: realtime.changesetSeen.noteSeen,
  });
  // A Plan project's statuses are read from every tab: load the rest once (usePlanTabSweep).
  usePlanTabSweep(hydrated, tabs.length, loadAllTabs);

  // Teams the signed-in user belongs to (docs/specs/013-workspace/teams.md), surfaced in the
  // search panel. Fetched lazily the first time search opens so
  // guest sessions and non-searching sessions never pay the request;
  // guests can't have teams, so the gate also requires an account id.
  // Signed-in only (guests can't have teams). Loaded for the whole
  // session, not just while search is open, because the floating
  // Explorer panel now surfaces teams + their projects (a Teams
  // accordion, team rows in Recent, the current team project —
  // docs/specs/013-workspace/team-shared-projects.md), so the data has to be present whenever the panel is.
  const teams = useTokenTeams(!!accountUserId && !workbenchMode);
  // Comment @-mentions (docs/specs/012-collaboration/comment-mentions.md): the project team's members as
  // candidates, and the notify a mentioning comment fires.
  const commentMentions = useCommentMentions({
    // A workbench reads no team and notifies no one.
    ownerId: workbenchMode ? null : (accountUserId ?? null),
    teams,
    projectTeamId,
    projectId,
  });
  useAssignRef(mentionNotifyRef, commentMentions.notifyMentioned);
  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0]!;
  // Comment reactions (docs/specs/012-collaboration/comment-reactions.md): whoever may comment may react, under
  // the collab key their answers use.
  const commentReactions = useCommentReactionScope({
    applyElementDelta,
    activeTab,
    selfKey: voteSelfId,
    selfName: selfParticipant.name,
    canReact: hydrated && participant.can.takePart,
  });
  // A colour picked with + joins the tab's custom colours, which every picker offers.
  const addCustomColour = useAddCustomColour({ activeId: activeTab.id, canEdit, tickTabs });
  // Plan starts on Hand and leaves Format out (docs/specs/026-plan/plan-mode.md "The tools").
  usePlanDefaultTool(canvasTool, setCanvasTool);
  // Vote privacy (docs/specs/012-collaboration/session-tools.md): while a hide-cursors vote is open on this tab,
  // peer cursors are neither sent nor drawn. Derived here so
  // the outbound gate (useEditorBroadcast) and the render gate
  // (usePresenceRows) read the same value off the synced tab.
  const voteCursorsHidden = voteHidesCursors(activeTab.vote);

  // The outbound cursor broadcaster lives in useEditorBroadcast. Same
  // throttle, same gates as before, just out of the page file.
  const { broadcastCursor } = useEditorBroadcast({
    roomRef,
    hydrated,
    projectId,
    projectShareable,
    projectTeamId,
    activeId,
    // A vote hides them, and so does a tab that shows none (a Form, a Session); a Board's or Sheet's ride in its
    // page (plan-cursors.ts).
    cursorsHidden: voteCursorsHidden || planCursorSpace(activeTab) === 'none',
    cursorSpace: planCursorSpace(activeTab),
  });
  const sharedSpace = useSharedSpace(projectTeamId);
  // Our drags, live for collaborators (docs/specs/008-canvas/drag-preview.md), whenever the room is open.
  useDragPreviewBroadcast({
    roomRef,
    live: hydrated && !!projectId && (projectShareable || !!sharedSpace),
    activeId,
  });
  // Viewport state (pan offset, zoom, the canvas wrapper ref the
  // measurements read through, and a parallel zoomRef the drag hook
  // reads each pointer-move) lives in useEditorViewport. The hook
  // is invoked further down, once `activeTab` is in scope; it
  // also owns `getViewportCenter` and `fitToScreen`.

  // Same trick for selfParticipant — the WS effect intentionally
  // omits selfParticipant from its dep list (re-opening the socket
  // on every name/colour change would be wasteful), so the
  // presence callback would otherwise close over a stale value
  // when reconciling unique colours.

  // Reconcile a stranded activeId: undoing a tab add/duplicate (or a
  // remote peer deleting the tab under us) removes the tab the id
  // points at. The render fallback above masks it visually, but every
  // mutator writes via `patchTab(ts, activeId, …)`, which no-ops on a
  // missing id — so edits would silently stop landing until the user
  // clicked a tab. Snap to the surviving fallback instead.
  useEffect(() => {
    if (tabs.length > 0 && tabs.every((t) => t.id !== activeId)) {
      setActiveId(tabs[0]!.id);
    }
  }, [tabs, activeId, setActiveId]);
  return {
    // An embed whose file was archived or deleted: the page shows nothing of it.
    embedUnavailable: putAway.unavailable,
    activeTab,
    addCustomColour,
    broadcastCursor,
    cardThreads,
    commentMentions,
    commentReactions,
    itemTypes,
    loadAllTabs,
    planItems,
    planPresence,
    pullRequests: pullRequests.statuses,
    receiveFocusRef,
    receiveCardReleasedRef,
    sheets,
    sheetsCommitRef,
    sheetsPlaceRef,
    teams,
    voteCursorsHidden,
  };
}

export type EditorPlanDataSlice = ReturnType<typeof useEditorPlanData>;
