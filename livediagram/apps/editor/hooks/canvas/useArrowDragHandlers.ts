import { finishMindConnectorRoute, resolveFinish, type Element } from '@livediagram/document';
import { createArrowDragHandlers } from '@liveworkspace/workbench/hooks/canvas/useArrowDragHandlers';
import { pointerToCanvas } from '@/lib/canvas';
import type { EditorDragDeps } from './useEditorDrag.types';

// The gestures a press on an arrow starts (docs/specs/008-canvas/arrow-bending.md), shared by the editors and bound
// to this one's elements and tools.
export const useArrowDragHandlers = createArrowDragHandlers<Element, EditorDragDeps>({
  pointerToCanvas,
  toolTakesPress: (d) => d.formatSourceId !== null || d.formatToolActive,
  // A mind connector the finish routes through corners is the map's shape, not the arrow's: there is no
  // stored bend to drag (docs/specs/009-elements/mind-node.md "Connectors"). A bubble map's straight spoke
  // can still be bowed: the bow is then picked on it, and a pick wins in every finish.
  bends: (arrow, tab) =>
    finishMindConnectorRoute(arrow, tab.elements, resolveFinish(arrow.finish, tab.finish))
      ?.style !== 'angled',
});
