import { useUndoLeftNotice } from '@liveworkspace/workbench/hooks/editor/useUndoLeftNotice';
import { useEditorHistory as useUndoRedo } from '../useEditorHistory';
import type { EditorSiteSlice } from './useEditorSite';
import type { EditorSession } from './useEditorSession';
import type { EditorSelection } from './useEditorSelection';
import type { EditorGates } from './useEditorGates';

// Undo and redo (../useEditorHistory): the handlers over the document history, gated like every other edit.
//
// One slice of useEditorState (../useEditorState.ts), which calls the slices in order and passes each the ones
// before it.
export function useEditorUndoState({
  sessionSlice,
  siteSlice,
  selectionSlice,
  gatesSlice,
}: {
  sessionSlice: EditorSession;
  siteSlice: EditorSiteSlice;
  selectionSlice: EditorSelection;
  gatesSlice: EditorGates;
}) {
  const { canHistoryUndo, canHistoryRedo, undoHistory, redoHistory } = siteSlice;
  const { setSelectedId } = selectionSlice;
  const { activeTabLocked } = gatesSlice;
  // An import's undo puts the view back where it was before the import, and its redo frames it again
  // (docs/specs/008-canvas/canvas-and-palette.md "Undoing an import brings its view back").
  // An undo or redo that left something as a collaborator has it says why.
  useUndoLeftNotice(sessionSlice.toast.info);
  // Undo / redo handlers. See useEditorHistory.
  return useUndoRedo({
    canUndo: canHistoryUndo,
    canRedo: canHistoryRedo,
    tabLocked: activeTabLocked,
    undoHistory,
    redoHistory,
    clearSelection: () => setSelectedId(null),
  });
}

export type EditorHistory = ReturnType<typeof useEditorUndoState>;
