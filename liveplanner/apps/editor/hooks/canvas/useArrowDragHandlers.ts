import { type Element } from '@liveplanner/project';
import { createArrowDragHandlers } from '@liveworkspace/workbench/hooks/canvas/useArrowDragHandlers';
import { pointerToCanvas } from '@/lib/canvas';
import type { EditorDragDeps } from './useEditorDrag.types';

// The gestures a press on an arrow starts (docs/specs/008-canvas/arrow-bending.md), shared by the editors and bound
// to this one's elements and tools.
export const useArrowDragHandlers = createArrowDragHandlers<Element, EditorDragDeps>({
  pointerToCanvas,
});
