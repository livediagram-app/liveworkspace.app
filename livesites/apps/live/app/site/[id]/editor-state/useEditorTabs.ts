import { useSiteActions } from '@/hooks/canvas/useSiteActions';
import { track } from '@/lib/telemetry';
import { useTabActions } from '@/hooks/persistence/useTabActions';
import { markNameConfirmed } from '@/lib/local-identity';
import { apiSaveTab } from '@/lib/api-client';
import { siteGrant } from '@/lib/api/site-grants';
import { getSessionSharePassword } from '@/lib/api/core';
import { useConnectedTabActions } from '@liveworkspace/workbench/components/connect/useConnectedTabActions';
import { createTab } from '../editor-page-helpers';
import type { EditorSiteSlice } from './useEditorSite';
import type { EditorSelection } from './useEditorSelection';
import type { EditorSession } from './useEditorSession';
import type { EditorCollaboration } from './useEditorCollaboration';

// Tabs and the site around them: the tab actions, connected tabs, the site's own actions, naming it, and answering
// the visitor's name prompt.
//
// One slice of useEditorState (../useEditorState.ts), which calls the slices in order and passes each the ones
// before it.
export function useEditorTabs({
  siteSlice,
  selectionSlice,
  sessionSlice,
  collaborationSlice,
}: {
  siteSlice: EditorSiteSlice;
  selectionSlice: EditorSelection;
  sessionSlice: EditorSession;
  collaborationSlice: EditorCollaboration;
}) {
  const { tabs, commitTabs, nameConfirmed, setNameConfirmed } = siteSlice;
  const { activeId, setActiveId, setSelectedId, setIdentityPromptOpen } = selectionSlice;
  const {
    selfParticipant,
    setSelfParticipant,
    copying,
    setCopying,
    sessionShareCode,
    confirm,
    toast,
    siteName,
    setSiteName,
    loadedTabIdsRef,
    markTabLoaded,
    siteId,
    isStructureReadOnly,
  } = sessionSlice;
  const { loadAllTabs } = collaborationSlice;
  // --- Tab actions ---------------------------------------------------------

  const { addTab, followConnectedTab, deleteTab } = useTabActions({
    tabs,
    activeId,
    canEditStructure: !isStructureReadOnly,
    createTab,
    commitTabs,
    markTabLoaded,
    isTabLoaded: (id: string) => loadedTabIdsRef.current.has(id),
    loadTabs: loadAllTabs,
    setActiveId,
    setSelectedId,
    toast,
  });
  // Connected tabs (liveworkspace/docs/specs/004-index/connected-tabs.md): the Connect list's add and the move to the new
  // tab, the host's grant for opening one, and Connect Again.
  const connectedTabs = useConnectedTabActions({
    tabs,
    hostKind: 'site',
    hostId: siteId,
    // The share code and its password, as the room asks with: a renewal without the password is refused.
    grantFor: async (id) =>
      (
        await siteGrant(
          id,
          sessionShareCode ? { code: sessionShareCode, password: getSessionSharePassword() } : null,
        )
      )?.grant ?? null,
    createTab,
    saveTab: (tab) => apiSaveTab(selfParticipant.id, siteId ?? '', tab, sessionShareCode),
    commitTabs,
    markTabLoaded,
    openTab: (id) => {
      setActiveId(id);
      setSelectedId(null);
    },
    toast,
  });
  // Design-level lifecycle + navigation (delete / duplicate /
  // move-to-folder / delete-folder, and the new / open / make-a-copy
  // full-page-load helpers). Operates on whole sites + the Explorer
  // list, distinct from per-tab lifecycle in useTabActions. See
  // useSiteActions.
  const { deleteSite, newSite, openSite, makeCopy } = useSiteActions({
    siteId,
    siteName,
    confirm,
    copying,
    setCopying,
    sessionShareCode,
  });

  // Mark the participant's name as "confirmed": they explicitly
  // dismissed at least one modal that prompted for it. Persisted in
  // localStorage so a returning visitor isn't re-prompted, and clears
  // the in-memory flag so the modal closes immediately.
  const confirmName = () => {
    // Welcome / identity-only modal is dismissed by confirming the
    // user's name. The closure check on the previous state means we
    // only emit on the transition, not every render that re-runs
    // this callback after the welcome flow.
    const wasOpen = !nameConfirmed;
    markNameConfirmed();
    setNameConfirmed(true);
    if (wasOpen) track('UI', 'Closed', 'Welcome');
  };

  // Name the open site: its own name, and its row in the Explorer panel's in-memory list, which would otherwise
  // show the old name until a reload (autosave persists the name).
  const nameSite = (name: string) => {
    setSiteName(name);
  };

  // The visitor name prompt (docs/specs/007-editor/new-site-route.md): Join keeps the name typed (or the one they
  // had), Cancel the one they had.
  const confirmIdentity = (name: string) => {
    if (name && name !== selfParticipant.name) setSelfParticipant((p) => ({ ...p, name }));
    confirmName();
    setIdentityPromptOpen(false);
  };
  const cancelIdentity = () => {
    confirmName();
    setIdentityPromptOpen(false);
  };

  return {
    addTab,
    followConnectedTab,
    deleteTab,
    connectedTabs,
    deleteSite,
    newSite,
    openSite,
    makeCopy,
    nameSite,
    confirmIdentity,
    cancelIdentity,
  };
}

export type EditorTabs = ReturnType<typeof useEditorTabs>;
