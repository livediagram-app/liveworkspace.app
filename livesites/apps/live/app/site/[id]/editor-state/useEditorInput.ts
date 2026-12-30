import { zoomSmoothly } from '@liveworkspace/workbench/lib/smooth-zoom';
import { openSearchWithPrefetch } from '@liveworkspace/workbench/lib/open-search';
import { track } from '@/lib/telemetry';
import { useEditorKeyboardShortcuts } from '@/hooks/canvas/useEditorKeyboardShortcuts';
import { siteFitRef } from '@/components/site/site-view';
import type { EditorSelection } from './useEditorSelection';
import type { EditorTools } from './useEditorTools';
import type { EditorSession } from './useEditorSession';
import type { EditorCollaboration } from './useEditorCollaboration';
import type { EditorViewport } from './useEditorViewport';
import type { EditorHistory } from './useEditorUndoState';

// Zen mode and the global keyboard shortcuts.
//
// One slice of useEditorState (../useEditorState.ts), which calls the slices in order and passes each the ones
// before it.
export function useEditorInput({
  selectionSlice,
  toolsSlice,
  sessionSlice,
  collaborationSlice,
  viewportSlice,
  historySlice,
}: {
  selectionSlice: EditorSelection;
  toolsSlice: EditorTools;
  sessionSlice: EditorSession;
  collaborationSlice: EditorCollaboration;
  viewportSlice: EditorViewport;
  historySlice: EditorHistory;
}) {
  const { readSelection, setSelectedId, setMultiSelectedIds } = selectionSlice;
  const { panelLayout, dialogs, setCanvasTool } = toolsSlice;
  const { shortcutsEnabled, isReadOnly, participant } = sessionSlice;
  const { loadAllTabs, activeTab } = collaborationSlice;
  const { viewport, fitToScreen } = viewportSlice;
  const { undo, redo } = historySlice;

  // Zen / focus mode (docs/specs/007-editor/zen-mode.md). Flips the chrome-hidden flag and emits
  // the toggle telemetry BEFORE the state change (matches the dark-mode /
  // settings pattern so an opt-out still reaches the wire).
  const toggleZenMode = () => {
    const next = !panelLayout.zenMode;
    track('UI', 'Toggled', next ? 'ZenModeOn' : 'ZenModeOff');
    panelLayout.setZenMode(next);
  };

  useEditorKeyboardShortcuts({
    readSelection,
    isReadOnly,
    siteTab: activeTab.site !== undefined,
    participant: participant.participating,
    undo,
    redo,
    setCanvasTool,
    // A site frames its current page's row with its own Fit, as the zoom menu does (site-editor.md "The canvas").
    onFitToScreen: () => {
      if (activeTab.site && siteFitRef.current) siteFitRef.current();
      else fitToScreen();
    },
    onDeselect: () => {
      setSelectedId(null);
      setMultiSelectedIds(new Set());
    },
    // Eased to the step (liveworkspace/docs/specs/011-workbench/smooth-zoom.md), stepping from where an ease is heading.
    onZoomIn: () => zoomSmoothly(viewport, (z) => Math.min(5, Math.round((z + 0.1) * 10) / 10)),
    onZoomOut: () => zoomSmoothly(viewport, (z) => Math.max(0.1, Math.round((z - 0.1) * 10) / 10)),
    onZoomReset: () => zoomSmoothly(viewport, 1),
    zenMode: panelLayout.zenMode,
    onToggleZen: toggleZenMode,
    onOpenSearch: () => openSearchWithPrefetch(dialogs.setSearchOpen, loadAllTabs),
    enabled: shortcutsEnabled,
  });

  return { toggleZenMode };
}

export type EditorInput = ReturnType<typeof useEditorInput>;
