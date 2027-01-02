import { onProfileSaved, participantWithProfile } from '@liveworkspace/settings-ui/profile-events';
import { useLastSeenFollow } from '@liveworkspace/workbench/hooks/persistence/useLastSeenFollow';
import { lastSeenCopies } from '@/lib/last-seen';
import { setOwnPictureShown } from '@/lib/own-picture';
import { useTabRevisions } from '@liveworkspace/workbench/hooks/editor/useTabRevisions';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Tab } from '@livesites/design';
import { apiSaveSelf } from '@/lib/api-client';
import { autosaveReadOnly } from '../editor-page-helpers';
import { useSyncInPlace } from '../useSyncInPlace';
import { useFollowMove } from '@liveworkspace/workbench/hooks/persistence/useFollowMove';
import { isOfflineIdSync, subscribeOfflineIds } from '@/lib/offline/offline-store';
import { useTakeOfflineInPlace } from '../useTakeOfflineInPlace';
import { useAutosave } from '../useAutosave';
import { createRemoteOpJournal, type RemoteOpJournal } from '../save-baseline';
import { useIdentityBootstrap } from '../useIdentityBootstrap';
import {
  createOwnElementWrites,
  type OwnElementWrites,
} from '@liveworkspace/workbench/lib/own-element-writes';
import type { EditorSiteSlice } from './useEditorSite';
import type { EditorSelection } from './useEditorSelection';
import type { EditorSession } from './useEditorSession';

// Saving and loading: the last-saved baselines and the peer-op journal, the live tabs ref, the per-tab autosave,
// Sync in place and Take Offline in place, the one-shot identity and document hydration, and keeping the
// participant record (and Settings › Profile changes) in step.
//
// One slice of useEditorState (../useEditorState.ts), which calls the slices in order and passes each the ones
// before it.
export function useEditorPersistence({
  siteSlice,
  selectionSlice,
  sessionSlice,
}: {
  siteSlice: EditorSiteSlice;
  selectionSlice: EditorSelection;
  sessionSlice: EditorSession;
}) {
  const {
    embedMode,
    workbenchMode,
    workbench,
    authLoaded,
    accountUserId,
    accountDisplayName,
    tabs,
    resetTabs,
    setNameConfirmed,
    setLoadedExistingSite,
    siteNotFound,
    setSiteNotFound,
    loadError,
    setLoadError,
    setLoadingSite,
  } = siteSlice;
  const { setSessionTabScope, activeId, setActiveId, setIdentityPromptOpen } = selectionSlice;
  const {
    selfParticipant,
    setSelfParticipant,
    realtime,
    roomRef,
    setSiteShareable,
    setSiteTeamId,
    setSiteShareCode,
    setIsOwner,
    setSiteOwnerName,
    passwordRetry,
    setSharePasswordGate,
    setSessionRole,
    sessionShareCode,
    setSessionShareCode,
    setSaveStatus,
    setSavedAt,
    siteName,
    setSiteName,
    loadedTabIdsRef,
    setLoadedTabIds,
    setWarmTabId,
    siteId,
    setSiteId,
    hydrated,
    setHydrated,
    refreshSiteList,
    siteTrashed,
    canEdit,
    participant,
  } = sessionSlice;
  // Per-tab autosave. The previous snapshot lives in a ref so we can
  // diff: any tab whose object reference changed since last save is
  // ours to PUT; tab order / design rename hit the metadata PUT.
  // Debounced 600ms: feels responsive without hammering the API.
  // docs/specs/006-site/per-tab-storage.md has the site.
  const lastSavedTabsRef = useRef<Tab[]>([]);
  const lastSavedNameRef = useRef<string>('');
  // Peer ops that land while a save is in flight (docs/specs/012-collaboration/collab-race-hardening.md); see save-baseline.
  const remoteOpJournalRef = useRef<RemoteOpJournal>(createRemoteOpJournal());
  // This editor's element writes the room has not sequenced yet (own-element-writes.ts): one stable object.
  const [ownWrites] = useState<OwnElementWrites>(createOwnElementWrites);
  // Peer ops applied to `tabs`, as state: the journal's count as of this render, for the autosave.
  const [opsApplied, setOpsApplied] = useState(0);
  const countAppliedOp = useCallback(() => setOpsApplied((n) => n + 1), []);

  // Latest tabs mirrored to a ref so timer-driven callbacks (e.g.
  // the opacity debounce below) can read the post-debounce state
  // rather than whatever was in scope when the timer was scheduled.
  // Declared before the realtime + autosave hooks so the Yjs seed
  // (useRoomConnection) and loadAllTabs prefetch can read current tabs.
  // A layout effect, so it is current before any passive effect: a child's effects run before this hook's, and a tab
  // window asking for its tab on the commit the tabs arrive found none of them, settled at once and never asked again.
  const tabsRef = useRef(tabs);
  useLayoutEffect(() => {
    tabsRef.current = tabs;
  }, [tabs]);

  // Per-tab autosave (debounced + beforeunload flush). See useAutosave;
  // the last-saved mirror refs above are seeded by the hydration effect.
  // The last revision known per tab, for the workbench's selection reference.
  const tabRevisions = useTabRevisions(realtime.changesetSeen.seen);
  // The last seen copy follows the open site (docs/specs/006-site/offline-mode.md "Warm open of a cloud site"):
  // its name and tab list as they change, its first tab as each save of it lands. Only a cloud site the open kept
  // a copy of is followed; never an embed, a workbench or an offline site.
  const lastSeen = useLastSeenFollow({
    follower: lastSeenCopies,
    reader: selfParticipant.id,
    itemId: siteId,
    following: hydrated && realtime.siteServerStored && !embedMode && !workbenchMode,
    serverStored: realtime.siteServerStored,
    hydrated,
    name: siteName,
    tabs,
  });
  const { hasUnsavedChanges } = useAutosave({
    hydrated,
    onSaveLanded: lastSeen.onSaveLanded,
    siteId,
    // A Participant saves too, its own way (participant below).
    isReadOnly: autosaveReadOnly({
      canEdit: canEdit || participant.participating,
      loadError: !!loadError,
      siteNotFound,
    }),
    participant: participant.participating,
    tabs,
    siteName,
    selfId: selfParticipant.id,
    sessionShareCode,
    lastSavedTabsRef,
    lastSavedNameRef,
    loadedTabIdsRef,
    remoteOpJournalRef,
    ownWrites,
    opsApplied,
    roomRef,
    setSaveStatus,
    setSavedAt,
    onSiteTrashed: () => siteTrashed.setSiteTrashed(true),
    changesetSeen: realtime.changesetSeen.seen,
    noteTabRevision: tabRevisions.noteSaved,
    catchUpRef: tabRevisions.catchUpRef,
  });
  // Sync Site from the Share dialog, with no reload (docs/specs/006-site/offline-mode.md "Syncing
  // in place").
  const syncToCloud = useSyncInPlace({
    siteId,
    ownerId: selfParticipant.id,
    hasUnsavedChanges,
    resetTabs,
    lastSavedTabsRef,
    setSiteServerStored: realtime.setSiteServerStored,
    refreshSiteList: () => refreshSiteList(),
  });
  // Take Offline in place, for the start screen's switch (docs/specs/006-site/offline-mode.md "Taking offline in place").
  const takeOfflineInPlace = useTakeOfflineInPlace({
    siteId,
    ownerId: selfParticipant.id,
    hasUnsavedChanges,
    setSiteServerStored: realtime.setSiteServerStored,
    refreshSiteList: () => refreshSiteList(),
  });
  // Either move made in another tab of this browser: this one follows it in place.
  useFollowMove({
    itemId: siteId,
    hydrated,
    serverStored: realtime.siteServerStored,
    setServerStored: realtime.setSiteServerStored,
    subscribeOfflineIds,
    isOfflineIdSync,
    onMoved: () => refreshSiteList(),
  });

  // Persist self only when name or color actually changed. Without
  // this guard the hydration GET → state set → effect fire chain
  // produced a useless PUT echoing the same values back to the
  // server. Status is in-memory only (the API doesn't store it) so
  // it doesn't count as a change.
  const lastPersistedSelfRef = useRef<{ name: string; color: string } | null>(null);

  // One-shot identity + design hydration. See useIdentityBootstrap.
  // Placed after the last-saved/loaded refs so they're declared before
  // being passed in.
  useIdentityBootstrap({
    authLoaded,
    passwordRetry,
    hydrated,
    accountUserId,
    accountDisplayName,
    embed: embedMode,
    workbench,
    activeId,
    selfParticipant,
    resetTabs,
    refs: {
      lastPersistedSelfRef,
      lastSavedTabsRef,
      lastSavedNameRef,
      loadedTabIdsRef,
      noteChangesetSeen: realtime.changesetSeen.noteSeen,
    },
    set: {
      setActiveId,
      setSiteId,
      setSiteName,
      setSiteNotFound,
      setLoadError,
      setSiteTrashed: siteTrashed.setSiteTrashed,
      setSiteOwnerName,
      setSiteShareable,
      setSiteShareCode,
      setSiteTeamId,
      setSiteServerStored: realtime.setSiteServerStored,
      setHydrated,
      setIsOwner,
      setLoadedExistingSite,
      setWarmTabId,
      setLoadedTabIds,
      setLoadingSite,
      setNameConfirmed,
      setSelfParticipant,
      setSessionRole,
      setSessionShareCode,
      setSessionCommunity: realtime.setSessionCommunity,
      setSessionTabScope,
      setSharePasswordGate,
      setIdentityPromptOpen,
    },
  });
  useEffect(() => {
    // The editor in a workbench never writes the participant record (I9). Nor does the placeholder:
    // a site kept Offline opens before the reader is known (docs/specs/006-site/offline-mode.md
    // "Instant open"), and 'self' is nobody's row.
    if (!hydrated || workbenchMode || selfParticipant.id === 'self') return;
    const prev = lastPersistedSelfRef.current;
    if (prev && prev.name === selfParticipant.name && prev.color === selfParticipant.color) {
      return;
    }
    lastPersistedSelfRef.current = { name: selfParticipant.name, color: selfParticipant.color };
    apiSaveSelf(selfParticipant).catch(() => {});
  }, [hydrated, selfParticipant, workbenchMode]);

  const selfParticipantRef = useRef(selfParticipant);
  useEffect(() => {
    selfParticipantRef.current = selfParticipant;
  }, [selfParticipant]);
  // A name or colour saved in Settings › Profile (docs/specs/007-editor/user-preferences.md, "This app or All") is
  // this editor's own at once: its cursor, name tag and presence avatar in the room follow it, with no reload. It is
  // already stored, so the participant write above is not sent again for it.
  useEffect(
    () =>
      onProfileSaved((saved) => {
        // Show My Google Picture (liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures"): the room hears it at once
        // (useRoomConnection's identity update), whoever this editor is.
        if (saved.showPicture !== undefined) setOwnPictureShown(saved.showPicture);
        const current = selfParticipantRef.current;
        if (current.id === 'self') return;
        const next = participantWithProfile(current, saved);
        if (!next) return;
        lastPersistedSelfRef.current = { name: next.name, color: next.color };
        setSelfParticipant(next);
      }),
    // A state setter (useEditorSession): stable, so this still subscribes once.
    [setSelfParticipant],
  );

  return {
    lastSavedTabsRef,
    lastSavedNameRef,
    remoteOpJournalRef,
    ownWrites,
    countAppliedOp,
    tabsRef,
    tabRevisions,
    hasUnsavedChanges,
    syncToCloud,
    takeOfflineInPlace,
    selfParticipantRef,
  };
}

export type EditorPersistence = ReturnType<typeof useEditorPersistence>;
