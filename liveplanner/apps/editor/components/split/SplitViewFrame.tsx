import dynamic from 'next/dynamic';
import { tabHasDrawing, type Tab } from '@liveplanner/project';
import {
  createSplitViewFrame,
  type SplitEditor,
} from '@liveworkspace/workbench/components/split/SplitViewFrame';
import { useEditorContext } from '@/app/project/[id]/EditorContext';
import { useSelectTab } from '@/app/project/[id]/useSelectTab';
import { isCanvasCovered } from '@/hooks/plan/plan-cover-store';

// The other pane loads with the first split: the SVG renderer and icon catalogues it draws with
// stay out of the editor's first load.
const SplitStaticPane = dynamic(() => import('./SplitStaticPane').then((m) => m.SplitStaticPane), {
  ssr: false,
});
const SplitTabPreview = dynamic(() => import('./SplitStaticPane').then((m) => m.SplitTabPreview), {
  ssr: false,
});

function useSplitEditor(): SplitEditor<Tab> {
  const ctx = useEditorContext();
  const { tabs, activeId, hydrated, loadedTabIds, viewport, canvasMainRef } = ctx;
  const { zenMode, embedMode, appChrome } = ctx;
  return {
    tabs,
    activeId,
    itemId: ctx.projectId,
    hydrated,
    loadedTabIds,
    loadTabs: ctx.loadAllTabs,
    selectTab: useSelectTab(),
    // Embeds and the workbench frame (no app chrome) keep one tab, like a phone.
    suspended: zenMode || embedMode || !appChrome,
    viewport,
    canvasMainRef,
    skipTabFitRef: ctx.skipTabFitRef,
    fitToScreen: ctx.fitToScreen,
  };
}

// Side by side tabs (docs/specs/007-editor/split-view.md), shared by the editors and bound to this one's tabs.
export const SplitViewFrame = createSplitViewFrame<Tab>({
  useSplitEditor,
  StaticPane: SplitStaticPane,
  TabPreview: SplitTabPreview,
  hasDrawing: tabHasDrawing,
  // A maximised board covers the canvas, whose view under it is not the pane's.
  isCanvasCovered,
});
