import { useModeDefaultTool } from '@liveworkspace/workbench/hooks/editor/useModeDefaultTool';
import { useOpenFilePutAway } from '@liveworkspace/workbench/hooks/persistence/useOpenFilePutAway';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useCommentMentions } from '@/hooks/collab/useCommentMentions';
import { useAddCustomColour } from '@liveworkspace/workbench/hooks/editor/useAddCustomColour';
import { useEditorBroadcast } from '@/hooks/collab/useEditorBroadcast';
import { useCommentReactionScope } from '@/hooks/collab/useCommentReactionScope';
import { participantKey } from '@liveworkspace/workbench/lib/identity';
import { ROOM_FULL_NOTICE } from '@/lib/api/room';
import { useTokenTeams } from '@/lib/explorer-host';
import { usePerTabLoad } from '../usePerTabLoad';
import { useRoomConnection } from '../useRoomConnection';
import { useRoomResync } from '../useRoomResync';
import { usePresenceBroadcast } from '../usePresenceBroadcast';
import { useAssignRef } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useChangesetFeed } from '../useChangesetFeed';
import type { EditorSiteSlice } from './useEditorSite';
import type { EditorSelection } from './useEditorSelection';
import type { EditorTools } from './useEditorTools';
import type { EditorSession } from './useEditorSession';
import type { EditorPersistence } from './useEditorPersistence';
import type { Tab } from '@livesites/design';
import {
  useTabDrafts,
  type TabDraftDoors,
  wordsOf,
} from '@liveworkspace/workbench/hooks/persistence/useTabDrafts';
import {
  apiAdoptPeerSave,
  apiDiscardDraft,
  apiTakeDraftReplay,
  onTabDraft,
} from '@/lib/api-client';

// This editor's tab calls' draft doors, for the shared drafts hook (read when called).
const TAB_DRAFT_DOORS: TabDraftDoors<Tab> = {
  takeReplay: (...args) => apiTakeDraftReplay(...args),
  discard: (...args) => apiDiscardDraft(...args),
  onDraft: (listener) => onTabDraft(listener),
};

// The room: in-place resync, the agent changeset feed, the WebSocket room and presence broadcast, the lazy per-tab load, teams and comment mentions, the active
// tab, comment reactions, the outbound cursor and view broadcasts, and the
// stranded-active-tab repair.
//
// One slice of useEditorState (../useEditorState.ts), which calls the slices in order and passes each the ones
// before it.
export function useEditorCollaboration({
  siteSlice,
  selectionSlice,
  toolsSlice,
  sessionSlice,
  persistenceSlice,
}: {
  siteSlice: EditorSiteSlice;
  selectionSlice: EditorSelection;
  toolsSlice: EditorTools;
  sessionSlice: EditorSession;
  persistenceSlice: EditorPersistence;
}) {
  const { embedMode, workbenchMode, workbench, accountUserId, tabs, applyRemoteOp, tickTabs } =
    siteSlice;
  const {
    sessionTabScope,
    activeId,
    setActiveId,
    selectionStore,
    setSelectedId,
    setMultiSelectedIds,
  } = selectionSlice;
  const { canvasTool, setCanvasTool } = toolsSlice;
  const {
    selfParticipant,
    setSelfParticipant,
    realtime,
    roomRef,
    siteShareable,
    siteTeamId,
    sessionShareCode,
    sessionShareCodeRef,
    applyElementDelta,
    mentionNotifyRef,
    toast,
    setSiteName,
    setLivePresence,
    setLiveAgents,
    lastSeenRef,
    markSeen,
    setRemoteTabFocus,
    setRemoteCursors,
    setRemoteViewports,
    setFollowerIds,
    followingRef,
    loadedTabIds,
    loadedTabIdsRef,
    setLoadedTabIds,
    setTabLoadErrors,
    tabLoadRetryNonce,
    markTabLoaded,
    siteId,
    hydrated,
    siteTrashed,
    canEdit,
    participant,
  } = sessionSlice;
  const {
    lastSavedTabsRef,
    lastSavedNameRef,
    remoteOpJournalRef,
    ownWrites,
    countAppliedOp,
    tabsRef,
    selfParticipantRef,
  } = persistenceSlice;
  // In-place recovery when the room can't replay our reconnect gap
  // (docs/specs/012-collaboration/resync-without-reload.md), in place of the page reload this used to do.
  const resyncFromServer = useRoomResync({
    siteId,
    selfId: selfParticipant.id,
    sessionShareCode,
    tabsRef,
    loadedTabIdsRef,
    applyRemoteOp,
    lastSavedTabsRef,
    setTabLoadErrors,
    noteChangesetSeen: realtime.changesetSeen.noteSeen,
    savedRevOf: persistenceSlice.tabRevisions.savedRevOf,
    catchUpRef: persistenceSlice.tabRevisions.catchUpRef,
    remoteOpJournalRef,
    roomRef,
    setSiteName,
    lastSavedNameRef,
  });
  // The toast's Show, set with the viewport (useEditorViewport): declared here, before the feed that calls it.
  const revealChangesetRef = useRef<((tabId: string, ids: readonly string[]) => void) | null>(null);
  // Agent changesets relayed through the room (docs/specs/024-agents/agent-changesets.md "In the
  // editor"): applied and toasted. See useChangesetFeed.
  const changesetFeed = useChangesetFeed({
    siteId,
    selfId: selfParticipant.id,
    sessionShareCodeRef,
    seenRef: realtime.changesetSeen.seenRef,
    noteSeen: realtime.changesetSeen.noteSeen,
    loadedTabIdsRef,
    markTabLoaded,
    applyRemoteOp,
    saveBaseline: { tabs: lastSavedTabsRef, name: lastSavedNameRef, journal: remoteOpJournalRef },
    countAppliedOp,
    refetchTabs: resyncFromServer,
    // Declared with the viewport, further down.
    revealInView: (tabId, ids) => revealChangesetRef.current?.(tabId, ids),
    activeTabId: activeId,
    toast,
    canUndo: canEdit,
  });
  // Realtime room: WebSocket per shared site (presence + ops). See
  // useRoomConnection.
  // Somebody has freed an element we were holding (docs/specs/007-editor/live-app.md lock). Only our
  // socket is sent this, so there is no target id to check.
  //
  // Clearing `selectedId` is the whole of it: usePresenceBroadcast already
  // fires a `select` op on every change, so peers' locks fall away through the
  // path that was there before this feature, and the room announces nothing to
  // anyone else.
  const receiveSelectionReleased = useCallback(
    ({ elementId }: { elementId: string; by: string }) => {
      setSelectedId((current) => (current === elementId ? null : current));
      setMultiSelectedIds((prev) => {
        if (!prev.has(elementId)) return prev;
        const next = new Set(prev);
        next.delete(elementId);
        return next;
      });
      // Said plainly, because an element vanishing from under you with no
      // explanation reads as a bug.
      toast.info('Somebody freed an element you were holding');
    },
    [setSelectedId, setMultiSelectedIds, toast],
  );

  // Archived or deleted elsewhere while open (liveworkspace one-explorer.md "Archived from elsewhere while open"): an
  // embed stays and says the file isn't available; the full editor leaves for the Explorer, or shows its deleted card.
  const putAway = useOpenFilePutAway({
    app: 'livesites',
    embed: embedMode,
    trashed: siteTrashed.trashed,
  });
  useRoomConnection({
    preRoomOutbox: realtime.preRoomOutbox,
    onAdderKey: participant.setAdderKey,
    hydrated,
    siteId,
    siteServerStored: realtime.siteServerStored,
    // A workbench session that ended stops the room (blueprint "The workbench page" step 6).
    // A Community visitor never joins the room: no cursors, no presence (docs/specs/025-community/community.md).
    // A file put away under an embed leaves its room for good.
    enabled: realtime.sessionCommunity === null && !workbench?.ended && !putAway.unavailable,
    embed: embedMode,
    onWorkbenchEnded: workbench ? () => workbench.end('revoked') : undefined,
    onRoomFull: () => toast.warning(ROOM_FULL_NOTICE),
    // Archived from anywhere (liveworkspace one-explorer.md "Archived from elsewhere while open"): whoever is in its
    // space leaves for the Explorer's archived toast, anyone else for the Explorer saying it was archived.
    onItemArchived: () => {
      if (siteId)
        putAway.archivedElsewhere(
          { id: siteId, title: lastSavedNameRef.current || null },
          realtime.isOwner || (siteTeamId !== null && sessionShareCode === null),
        );
    },
    siteTeamId,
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
    setRemoteCursors,
    setRemoteTabFocus,
    setRemoteViewports,
    setSiteName,
    setSelfParticipant,
    receiveSelectionReleased,
    setFollowerIds,
    readFollowing: () => followingRef.current,
    receiveSiteTrashed: () => siteTrashed.setSiteTrashed(true),
    resyncFromServer,
    receiveChangeset: changesetFeed.receiveChangeset,
    // A peer's landed save moves this Editor's delta base copy, when its baseline proves to hold what was stored
    // (docs/specs/006-site/delta-saves.md "A peer's save moves the base copy"). Nobody else saves deltas.
    receiveTabSaved: (tab, rev, digest) => {
      if (!siteId || !canEdit || participant.participating) return;
      void apiAdoptPeerSave(siteId, tab, rev, digest);
    },
    onRoomJoined: () => {
      void changesetFeed.checkSinceLoad();
    },
  });

  // This browser's drafts of unsaved changes: one a load put back goes on screen and saves, one overtaken is said
  // (docs/specs/006-site/delta-saves.md "Drafts of unsaved changes").
  useTabDrafts({
    drafts: TAB_DRAFT_DOORS,
    hydrated,
    itemId: siteId,
    selfId: selfParticipant.id,
    mayEdit: canEdit && !participant.participating,
    tabsRef,
    lastSavedTabsRef,
    loadedTabIds,
    applyLoaded: applyRemoteOp,
    toast,
    copyOf: wordsOf,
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
    siteId,
    siteServerStored: realtime.siteServerStored,
    selection: selectionStore,
    activeId,
    roomRef,
    writing: presenceWriting,
  });

  // Lazy fetch the active tab's full payload on first open, plus the
  // search panel's load-everything prefetch. See usePerTabLoad.
  const { loadAllTabs } = usePerTabLoad({
    hydrated,
    siteId,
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

  // Teams the signed-in user belongs to (docs/specs/013-workspace/teams.md), surfaced in the
  // search panel. Fetched lazily the first time search opens so
  // guest sessions and non-searching sessions never pay the request;
  // guests can't have teams, so the gate also requires an account id.
  // Signed-in only (guests can't have teams). Loaded for the whole
  // session, not just while search is open, because the floating
  // Explorer panel now surfaces teams + their sites (a Teams
  // accordion, team rows in Recent, the current team site,
  // docs/specs/013-workspace/team-shared-sites.md), so the data has to be present whenever the panel is.
  const teams = useTokenTeams(!!accountUserId && !workbenchMode);
  // Comment @-mentions (docs/specs/012-collaboration/comment-mentions.md): the site team's members as
  // candidates, and the notify a mentioning comment fires.
  const commentMentions = useCommentMentions({
    // A workbench reads no team and notifies no one.
    ownerId: workbenchMode ? null : (accountUserId ?? null),
    teams,
    siteTeamId,
    siteId,
  });
  useAssignRef(mentionNotifyRef, commentMentions.notifyMentioned);
  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0]!;
  // Comment reactions (docs/specs/012-collaboration/comment-reactions.md): whoever may comment may react, under
  // the collab key this browser's hello publishes.
  const commentReactions = useCommentReactionScope({
    applyElementDelta,
    activeTab,
    selfKey: participantKey(selfParticipant),
    selfName: selfParticipant.name,
    canReact: participant.can.takePart,
  });
  // A colour picked with + joins the tab's custom colours, which every picker offers.
  const addCustomColour = useAddCustomColour({ activeId: activeTab.id, canEdit, tickTabs });
  // The tool the editor starts with: Select, or Hand on a phone.
  useModeDefaultTool(canvasTool, setCanvasTool, embedMode);

  // Our cursor and our view, sent to the room (useEditorBroadcast).
  const { broadcastCursor, broadcastViewport } = useEditorBroadcast({
    roomRef,
    hydrated,
    siteId,
    siteShareable,
    siteTeamId,
    activeId,
  });
  // Reconcile a stranded activeId: undoing a tab add/duplicate (or a
  // remote peer deleting the tab under us) removes the tab the id
  // points at. The render fallback above masks it visually, but every
  // mutator writes via `patchTab(ts, activeId, …)`, which no-ops on a
  // missing id, so edits would silently stop landing until the user
  // clicked a tab. Snap to the surviving fallback instead.
  useEffect(() => {
    if (tabs.length > 0 && tabs.every((t) => t.id !== activeId)) {
      setActiveId(tabs[0]!.id);
    }
  }, [tabs, activeId, setActiveId]);

  return {
    // An embed whose file was archived or deleted: the page shows nothing of it.
    embedUnavailable: putAway.unavailable,
    revealChangesetRef,
    changesetFeed,
    loadAllTabs,
    teams,
    commentMentions,
    activeTab,
    commentReactions,
    addCustomColour,
    broadcastCursor,
    broadcastViewport,
  };
}

export type EditorCollaboration = ReturnType<typeof useEditorCollaboration>;
