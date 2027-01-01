'use client';

import type { EditorSurface } from '@liveworkspace/workbench/lib/editor-surface';
import { editorView } from './editor-state/editor-view';
import { useEditorCollaboration } from './editor-state/useEditorCollaboration';
import { useEditorComments } from './editor-state/useEditorComments';
import { useEditorSite } from './editor-state/useEditorSite';
import { useEditorUndoState } from './editor-state/useEditorUndoState';
import { useEditorInput } from './editor-state/useEditorInput';
import { useEditorGates } from './editor-state/useEditorGates';
import { useEditorPersistence } from './editor-state/useEditorPersistence';
import { useEditorSelection } from './editor-state/useEditorSelection';
import { useEditorSession } from './editor-state/useEditorSession';
import { useEditorTabs } from './editor-state/useEditorTabs';
import { useEditorTools } from './editor-state/useEditorTools';
import { useEditorViewport } from './editor-state/useEditorViewport';
import { useEditorWorkbench } from './editor-state/useEditorWorkbench';

// The editor's state: every hook the site page runs, composed in one order, and the one view-model
// EditorContext hands the editor (docs/development/architecture.md "Editor state").
//
// Each concern is a hook in editor-state/ that takes the slices before it and returns the values the ones after it
// read. They run in this order and no other: a hook's effects run in call order, and some rely on another's having
// run first (the tabs ref is current before the room seeds from it and before the split view asks for its tab).
// Dependencies flow one way, down this list; a value a hook needs from one further down reaches it through a ref
// declared up the list and filled further down (the changeset reveal, the mention notify).
//
// editorView picks the view-model's fields out of the slices.
//
// The React Compiler memoises this composer and every slice, as it did the single hook they were cut from: each
// slice's values are memoised on the fields of the slices it reads, and the view on the slices.
export function useEditorState(opts: { surface?: EditorSurface } = {}) {
  const siteSlice = useEditorSite(opts);
  const selectionSlice = useEditorSelection({ siteSlice });
  const toolsSlice = useEditorTools({ siteSlice });
  const sessionSlice = useEditorSession({ siteSlice, selectionSlice, toolsSlice });
  const persistenceSlice = useEditorPersistence({ siteSlice, selectionSlice, sessionSlice });
  const collaborationSlice = useEditorCollaboration({
    siteSlice,
    selectionSlice,
    toolsSlice,
    sessionSlice,
    persistenceSlice,
  });
  const viewportSlice = useEditorViewport({
    selectionSlice,
    sessionSlice,
    persistenceSlice,
    collaborationSlice,
  });
  const commentsSlice = useEditorComments({
    siteSlice,
    selectionSlice,
    sessionSlice,
    collaborationSlice,
  });
  const gatesSlice = useEditorGates({
    selectionSlice,
    sessionSlice,
    collaborationSlice,
    viewportSlice,
    commentsSlice,
  });
  const historySlice = useEditorUndoState({ sessionSlice, siteSlice, selectionSlice, gatesSlice });
  const tabsSlice = useEditorTabs({ siteSlice, selectionSlice, sessionSlice, collaborationSlice });
  const inputSlice = useEditorInput({
    selectionSlice,
    toolsSlice,
    sessionSlice,
    collaborationSlice,
    viewportSlice,
    historySlice,
  });
  useEditorWorkbench({
    siteSlice,
    selectionSlice,
    sessionSlice,
    persistenceSlice,
    collaborationSlice,
  });
  return editorView({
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
  });
}
