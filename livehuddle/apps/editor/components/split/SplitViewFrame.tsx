import dynamic from 'next/dynamic';
import { tabHasDrawing, type Tab } from '@livehuddle/document';
import {
  createSplitViewFrame,
  type SplitEditor,
} from '@liveworkspace/workbench/components/split/SplitViewFrame';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { useSelectTab } from '@/app/document/[id]/useSelectTab';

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
  const { embedMode, appChrome } = ctx;
  return {
    tabs,
    activeId,
    itemId: ctx.documentId,
    hydrated,
    loadedTabIds,
    loadTabs: ctx.loadAllTabs,
    selectTab: useSelectTab(),
    // Embeds (no app chrome) keep one tab, like a phone.
    suspended: embedMode || !appChrome,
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
});
