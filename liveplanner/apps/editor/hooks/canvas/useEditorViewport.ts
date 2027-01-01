import { isBoxed, unionBoxedBounds, type Element } from '@liveplanner/project';
import { createEditorViewport } from '@liveworkspace/workbench/hooks/canvas/useEditorViewport';
import { useFittedTab } from '@liveworkspace/workbench/hooks/canvas/useRefittedTab';
import { isFocusedOnAdd } from '@/hooks/plan/useFocusNewPlanElement';
import { tabFitView } from '@/lib/tab-fit-view';

// The canvas's view (docs/specs/008-canvas/blueprints/viewport-store.md), shared by the editors and bound to this
// one's elements.
export const useEditorViewport = createEditorViewport<Element>({
  tabFitView,
  useTabFit: useFittedTab,
  // A board, view or Sheet glides to fit instead (useFocusNewPlanElement): one glide, not two.
  boxToReveal: (el) => (isBoxed(el) && !isFocusedOnAdd(el) ? el : null),
  boundsOf: (elements) =>
    unionBoxedBounds(elements, new Set(elements.filter(isBoxed).map((el) => el.id))),
});
