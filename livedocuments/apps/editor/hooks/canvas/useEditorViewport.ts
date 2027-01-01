import { isBoxed, unionBoxedBounds, type Element } from '@livedocuments/document';
import { createEditorViewport } from '@liveworkspace/workbench/hooks/canvas/useEditorViewport';
import { useRefittedTab } from '@liveworkspace/workbench/hooks/canvas/useRefittedTab';
import { tabFitView } from '@/lib/tab-fit-view';

// The canvas's view (docs/specs/008-canvas/blueprints/viewport-store.md), shared by the editors and bound to this
// one's elements.
export const useEditorViewport = createEditorViewport<Element>({
  tabFitView,
  useTabFit: useRefittedTab,
  boxToReveal: (el) => (isBoxed(el) ? el : null),
  boundsOf: (elements) =>
    unionBoxedBounds(elements, new Set(elements.filter(isBoxed).map((el) => el.id))),
});
