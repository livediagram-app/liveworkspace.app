import { type Element } from '@livedesign/design';
import { createArrowDragHandlers } from '@liveworkspace/workbench/hooks/canvas/useArrowDragHandlers';
import { pointerToCanvas } from '@/lib/canvas';
import type { EditorDragDeps } from './useEditorDrag.types';

// The gestures a press on an arrow starts (docs/specs/008-canvas/arrow-bending.md), shared by the editors and bound
// to this one's elements and tools.
export const useArrowDragHandlers = createArrowDragHandlers<Element, EditorDragDeps>({
  pointerToCanvas,
  // Inspect takes a press too (docs/specs/007-editor/wireframe-pages.md "Inspect").
  toolTakesPress: (d) =>
    d.formatSourceId !== null || d.formatToolActive || d.inspectToolActive === true,
});
