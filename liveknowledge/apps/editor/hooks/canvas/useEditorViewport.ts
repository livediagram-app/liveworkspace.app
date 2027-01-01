import { isBoxed, unionBoxedBounds, type Element } from '@liveknowledge/document';
import { createEditorViewport } from '@liveworkspace/workbench/hooks/canvas/useEditorViewport';
import { useRefittedTab } from '@liveworkspace/workbench/hooks/canvas/useRefittedTab';
import { createPageViewportStore } from '@/lib/page-surface/page-viewport-store';
import { tabFitView } from '@/lib/tab-fit-view';

// The canvas's view (docs/specs/008-canvas/blueprints/viewport-store.md), shared by the editors and bound to this
// one's elements.
export const useEditorViewport = createEditorViewport<Element>({
  tabFitView,
  useTabFit: useRefittedTab,
  boxToReveal: (el) => (isBoxed(el) ? el : null),
  // The page's locked view (docs/specs/030-knowledgebase/blueprints/page-surface.md "The store"): its zoom and
  // sideways place are the lock's, a move down the page is the window's scroll. A scroll tells the view's readers
  // only while something in screen space follows an element (one is selected).
  createStore: (readSelection) =>
    createPageViewportStore({
      followsScroll: () => {
        const selection = readSelection();
        return selection.selectedId !== null || selection.multiSelectedIds.size > 0;
      },
    }),
  boundsOf: (elements) =>
    unionBoxedBounds(elements, new Set(elements.filter(isBoxed).map((el) => el.id))),
});
