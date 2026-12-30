import { announce } from '@liveworkspace/workbench/lib/announcer';
import { track } from '@/lib/telemetry';

// Undo and redo: pure snapshot moves on the site's history (useSiteHistory); each also lets go of the selection, so
// nothing points at what the step just took away.
export function useEditorHistory(opts: {
  canUndo: boolean;
  canRedo: boolean;
  // A locked active tab pauses undo and redo on every route (toolbar, keyboard, command palette), so an
  // undo can't unlock the tab or roll it back past the lock (docs/specs/008-canvas/canvas-and-palette.md
  // "A locked tab pauses undo and redo").
  tabLocked: boolean;
  undoHistory: () => void;
  redoHistory: () => void;
  clearSelection: () => void;
}) {
  const { tabLocked, undoHistory, redoHistory, clearSelection } = opts;
  const canUndo = opts.canUndo && !tabLocked;
  const canRedo = opts.canRedo && !tabLocked;

  const undo = () => {
    if (!canUndo) return;
    track('Document', 'Undone');
    announce('Undid the last change');
    undoHistory();
    clearSelection();
  };

  const redo = () => {
    if (!canRedo) return;
    track('Document', 'Redone');
    announce('Redid the last change');
    redoHistory();
    clearSelection();
  };

  return { undo, redo, canUndo, canRedo };
}
