// Viewport state for the canvas: pan offset, zoom level and the wrapper ref every measurement reads through, with the
// moves that aim it: the opening view, an arbitrary rectangle, and a place brought into view.

import { useCallback } from 'react';
import {
  useCanvasView,
  useFitToBounds,
  useScrollIntoView,
  type CanvasView,
  type FitToBounds,
  type ScrollIntoView,
} from '@liveworkspace/workbench/hooks/canvas/useCanvasView';

type EditorViewportApi = CanvasView & {
  // Back to the opening view: the origin at 100%. A site frames its page row itself (site-view.ts).
  fitToScreen: () => void;
  // Frame an ARBITRARY rectangle (following someone's view frames what they see), rather than the whole tab.
  fitToBounds: FitToBounds;
  // Pan (and zoom out if needed) until the given canvas-coord bounds are fully on screen: the keyboard traversal's
  // focus-follows-selection (docs/specs/004-interface-design/canvas-accessibility.md) and a collab deep link's.
  scrollIntoView: ScrollIntoView;
};

export function useEditorViewport(): EditorViewportApi {
  const view = useCanvasView();
  const { setViewportOffset, setViewportZoom, canvasMainRef } = view;
  const scrollIntoView = useScrollIntoView(view);

  const fitToScreen = useCallback(() => {
    if (!canvasMainRef.current) return;
    setViewportZoom(1);
    setViewportOffset({ x: 0, y: 0 });
  }, [canvasMainRef, setViewportOffset, setViewportZoom]);
  const fitToBounds = useFitToBounds(view);

  return { ...view, fitToScreen, fitToBounds, scrollIntoView };
}
