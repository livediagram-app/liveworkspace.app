import { useCanvasTool } from '@/hooks/canvas/useCanvasTool';
import { usePanelLayout } from '../usePanelLayout';
import { useEditorDialogs } from '../useEditorDialogs';
import type { EditorSiteSlice } from './useEditorSite';

// The chrome flags and the canvas tool: zen mode, the dialogs, and Select or Hand.
//
// One slice of useEditorState (../useEditorState.ts), which calls the slices in order and passes each the ones
// before it.
export function useEditorTools({ siteSlice }: { siteSlice: EditorSiteSlice }) {
  const { embedMode } = siteSlice;
  const panelLayout = usePanelLayout();
  const dialogs = useEditorDialogs();
  // In embeds the default tool is Hand (pan): a drag-on-empty should scroll the canvas
  // (docs/specs/013-workspace/embeds.md).
  const [canvasTool, setCanvasTool] = useCanvasTool({ defaultPan: embedMode });

  return { panelLayout, dialogs, canvasTool, setCanvasTool };
}

export type EditorTools = ReturnType<typeof useEditorTools>;
