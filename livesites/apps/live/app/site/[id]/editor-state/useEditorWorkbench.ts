import { useWorkbenchEnd } from '../useWorkbenchEnd';
import { useWorkbenchMessages } from '../useWorkbenchMessages';
import type { EditorSiteSlice } from './useEditorSite';
import type { EditorSelection } from './useEditorSelection';
import type { EditorSession } from './useEditorSession';
import type { EditorPersistence } from './useEditorPersistence';
import type { EditorCollaboration } from './useEditorCollaboration';

// The workbench's side of the conversation (useWorkbenchMessages) and the ends the editor learns of.
//
// One slice of useEditorState (../useEditorState.ts), which calls the slices in order and passes each the ones
// before it.
export function useEditorWorkbench({
  siteSlice,
  selectionSlice,
  sessionSlice,
  persistenceSlice,
  collaborationSlice,
}: {
  siteSlice: EditorSiteSlice;
  selectionSlice: EditorSelection;
  sessionSlice: EditorSession;
  persistenceSlice: EditorPersistence;
  collaborationSlice: EditorCollaboration;
}) {
  const { workbench, tabs, siteNotFound, loadError } = siteSlice;
  const { activeId, selectionStore } = selectionSlice;
  const { sessionRole, siteName, siteId, hydrated, siteTrashed } = sessionSlice;
  const { tabRevisions } = persistenceSlice;
  const { revealChangesetRef } = collaborationSlice;
  // The workbench's side of the conversation, and the ends the editor learns of.
  useWorkbenchMessages({
    workbench,
    hydrated,
    failed: siteNotFound || !!loadError,
    siteId,
    siteName,
    tabs,
    activeId,
    sessionRole,
    selection: selectionStore,
    revOf: tabRevisions.revOf,
    revealInView: (tabId, ids) => revealChangesetRef.current?.(tabId, ids),
  });
  // A live embed's host takes the frame away once the file is put away, archived too.
  useWorkbenchEnd(workbench, siteTrashed.trashed || collaborationSlice.embedUnavailable);
}
