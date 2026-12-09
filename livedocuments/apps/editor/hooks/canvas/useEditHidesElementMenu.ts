// Editing shows one bar (docs/specs/008-canvas/canvas-and-palette.md "Editing shows one bar", Work Tracker 1655):
// while a label is edited its floating text toolbar is the only panel on it. The element menu never opens beside the
// edit, and one already open for the element being edited (a right-click, then a double-click or Space) closes as
// the edit begins. The element menu is the selected, not-edited element's, opened by a right-click or a long-press.

import { useEffect } from 'react';
import type { EditorContextMenuState } from '@/components/palette/EditorContextMenu';

/** The menu state once `editingId` starts being edited: an element menu for it closes, anything else stays. */
export function menuWhileEditing(
  cur: EditorContextMenuState | null,
  editingId: string | null,
): EditorContextMenuState | null {
  if (!editingId || !cur || cur.mode !== 'element' || cur.elementId !== editingId) return cur;
  return null;
}

export function useEditHidesElementMenu({
  editingId,
  setContextMenu,
}: {
  editingId: string | null;
  setContextMenu: React.Dispatch<React.SetStateAction<EditorContextMenuState | null>>;
}) {
  useEffect(() => {
    if (!editingId) return;
    // The same state object back when there is nothing to close, so nothing re-renders.
    setContextMenu((cur) => menuWhileEditing(cur, editingId));
  }, [editingId, setContextMenu]);
}
