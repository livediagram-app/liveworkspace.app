import { writeUserPreferences } from '@/lib/user-preferences';
import type { EditorSiteSlice } from './useEditorSite';
import type { EditorSelection } from './useEditorSelection';
import type { EditorTools } from './useEditorTools';
import type { EditorSession } from './useEditorSession';
import type { EditorPersistence } from './useEditorPersistence';
import type { EditorCollaboration } from './useEditorCollaboration';
import type { EditorViewport } from './useEditorViewport';
import type { EditorComments } from './useEditorComments';
import type { EditorGates } from './useEditorGates';
import type { EditorHistory } from './useEditorUndoState';
import type { EditorTabs } from './useEditorTabs';
import type { EditorInput } from './useEditorInput';

// The editor's view-model: every field EditorContext hands the editor, picked out of useEditorState's slices.
export function editorView({
  siteSlice,
  selectionSlice,
  toolsSlice,
  sessionSlice,
  persistenceSlice,
  collaborationSlice,
  viewportSlice,
  commentsSlice,
  gatesSlice,
  historySlice,
  tabsSlice,
  inputSlice,
}: {
  siteSlice: EditorSiteSlice;
  selectionSlice: EditorSelection;
  toolsSlice: EditorTools;
  sessionSlice: EditorSession;
  persistenceSlice: EditorPersistence;
  collaborationSlice: EditorCollaboration;
  viewportSlice: EditorViewport;
  commentsSlice: EditorComments;
  gatesSlice: EditorGates;
  historySlice: EditorHistory;
  tabsSlice: EditorTabs;
  inputSlice: EditorInput;
}) {
  return {
    surface: siteSlice.surface,
    addCustomColour: collaborationSlice.addCustomColour,
    workbenchMode: siteSlice.workbenchMode,
    appChrome: siteSlice.appChrome,
    workbench: siteSlice.workbench,
    // Whether sign-in has answered, so the start screen's switch never words a signed-in person as a guest.
    authLoaded: siteSlice.authLoaded,
    // Tab-scoped share session (docs/specs/013-workspace/tab-scoped-share-links.md).
    sessionTabScope: selectionSlice.sessionTabScope,
    // Whether anything edited is still unsaved: the new version prompt reloads only once it is not
    // (docs/specs/016-platform/new-version-prompt.md).
    hasUnsavedChanges: persistenceSlice.hasUnsavedChanges,
    syncToCloud: persistenceSlice.syncToCloud,
    takeOfflineInPlace: persistenceSlice.takeOfflineInPlace,
    isStructureReadOnly: sessionSlice.isStructureReadOnly,
    confirm: sessionSlice.confirm,
    ...toolsSlice.panelLayout,
    ...toolsSlice.dialogs,
    ...selectionSlice.uiState,
    ...sessionSlice.persistence,
    ...sessionSlice.realtime,
    activeTab: collaborationSlice.activeTab,
    activeTabLocked: gatesSlice.activeTabLocked,
    activeTabConnected: gatesSlice.activeTabConnected,
    connectedTabs: tabsSlice.connectedTabs,
    addComment: sessionSlice.addComment,
    addTab: tabsSlice.addTab,
    broadcastCursor: collaborationSlice.broadcastCursor,
    // The commit choke point, for the site editor (docs/specs/030-site/site-model.md "Where it lives").
    commitTabs: siteSlice.commitTabs,
    // A field typed into live, one undo step for the whole edit (the site Design panel's words): the step is marked
    // once, each keystroke ticks the present, and an edit that ends where it began takes its step back.
    tickTabs: siteSlice.tickTabs,
    markCheckpoint: siteSlice.markCheckpoint,
    cancelToCheckpoint: siteSlice.cancelToCheckpoint,
    canRedo: historySlice.canRedo,
    canUndo: historySlice.canUndo,
    canvasMainRef: viewportSlice.canvasMainRef,
    // Side by side (docs/specs/007-editor/split-view.md) hands the editor a tab already aimed.
    skipTabFitRef: viewportSlice.skipTabFitRef,
    canvasTool: toolsSlice.canvasTool,
    accountDisplayName: siteSlice.accountDisplayName,
    accountUserId: siteSlice.accountUserId,
    closeComments: sessionSlice.closeComments,
    commentRows: commentsSlice.commentRows,
    commentThreadOpenId: sessionSlice.commentThreadOpenId,
    deleteComment: sessionSlice.deleteComment,
    deleteSite: tabsSlice.deleteSite,
    deleteTab: tabsSlice.deleteTab,
    siteId: sessionSlice.siteId,
    siteNotFound: siteSlice.siteNotFound,
    loadError: siteSlice.loadError,
    siteTrashed: sessionSlice.siteTrashed,
    embedUnavailable: collaborationSlice.embedUnavailable,
    embedMode: siteSlice.embedMode,
    fitToScreen: viewportSlice.fitToScreen,
    hydrated: sessionSlice.hydrated,
    identityOnlyScreenOpen: commentsSlice.identityOnlyScreenOpen,
    identityTrayOpen: commentsSlice.identityTrayOpen,
    isPinchingRef: viewportSlice.isPinchingRef,
    isReadOnly: sessionSlice.isReadOnly,
    // What this session may do (docs/specs/013-workspace/share-roles.md): a Participant's content gestures.
    can: sessionSlice.participant.can,
    participating: sessionSlice.participant.participating,
    activeTabLoadState: gatesSlice.activeTabLoadState,
    commentMentions: collaborationSlice.commentMentions,
    commentReactions: collaborationSlice.commentReactions,
    livePresence: sessionSlice.livePresence,
    followMe: viewportSlice.followMe,
    loadAllTabs: collaborationSlice.loadAllTabs,
    loadedTabIds: sessionSlice.loadedTabIds,
    loadingSite: siteSlice.loadingSite,
    makeCopy: tabsSlice.makeCopy,
    newSite: tabsSlice.newSite,
    openComments: sessionSlice.openComments,
    openSite: tabsSlice.openSite,
    participantsByTab: commentsSlice.participantsByTab,
    redo: historySlice.redo,
    remoteCursorRows: commentsSlice.remoteCursorRows,
    followConnectedTab: tabsSlice.followConnectedTab,
    resolveThread: sessionSlice.resolveThread,
    retryActiveTabLoad: sessionSlice.retryActiveTabLoad,
    selfParticipant: sessionSlice.selfParticipant,
    // The Share dialog's "Sharing as" renames a guest.
    setSelfParticipant: sessionSlice.setSelfParticipant,
    setLoadingSite: siteSlice.setLoadingSite,
    setUserPreferences: sessionSlice.setUserPreferences,
    setViewportOffset: viewportSlice.setViewportOffset,
    setViewportZoom: viewportSlice.setViewportZoom,
    confirmIdentity: tabsSlice.confirmIdentity,
    cancelIdentity: tabsSlice.cancelIdentity,
    nameSite: tabsSlice.nameSite,
    tabs: siteSlice.tabs,
    siteTeamId: sessionSlice.siteTeamId,
    setSiteTeamId: sessionSlice.setSiteTeamId,
    emailEnabled: viewportSlice.emailEnabled,
    actionPopoverOpenId: commentsSlice.actionPopoverOpenId,
    actionRows: commentsSlice.actionRows,
    assignActionFor: commentsSlice.assignActionFor,
    assignActionId: commentsSlice.assignActionId,
    closeActionPopover: commentsSlice.closeActionPopover,
    closeAssignActionDialog: commentsSlice.closeAssignActionDialog,
    completeAction: commentsSlice.completeAction,
    deleteAction: commentsSlice.deleteAction,
    openActionPopover: commentsSlice.openActionPopover,
    openAssignActionDialog: commentsSlice.openAssignActionDialog,
    reopenAction: commentsSlice.reopenAction,
    wontDoAction: commentsSlice.wontDoAction,
    saveAction: commentsSlice.saveAction,
    teams: collaborationSlice.teams,
    siteList: sessionSlice.siteList,
    toggleZenMode: inputSlice.toggleZenMode,
    undo: historySlice.undo,
    unresolveThread: sessionSlice.unresolveThread,
    userPreferences: sessionSlice.userPreferences,
    viewport: viewportSlice.viewport,
    writeUserPreferences,
    imageContext: sessionSlice.imageContext,
  };
}
