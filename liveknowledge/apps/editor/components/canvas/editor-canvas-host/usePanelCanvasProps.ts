import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { track } from '@/lib/telemetry';

// The Canvas props for the floating panels and docks (EditorCanvasHost): the format panel, Theme & canvas, and the Collaborate panel's comment and action rows.
export function usePanelCanvasProps({
  styleOnPages,
  goToRowElement,
}: {
  // The tab has pages, so Tab Style is on each page's title bar rather than the bottom-right cluster.
  styleOnPages: boolean;
  // A Collaborate panel row goes to its card, brought into view.
  goToRowElement: (id: string) => void;
}) {
  const {
    formatConfig,
    onToggleFormatGroup,
    onSetFormatMode,
    formatPanelPosition,
    setFormatPanelPosition,
    actionRows,
    commentRows,
    commentsPanelPosition,
    embedMode,
    isReadOnly,
    openActionPopover,
    completeAction,
    reopenAction,
    openComments,
    setCanvasThemeTab,
    setCommentsPanelPosition,
  } = useEditorContext();
  return {
    formatConfig,
    onToggleFormatGroup,
    onSetFormatMode,
    formatPanelPosition,
    onMoveFormatPanel: (x: number, y: number) => setFormatPanelPosition({ x, y }),
    onResetFormatPanel: () => setFormatPanelPosition(null),
    // Bottom-dock Theme & canvas button (docs/specs/011-theme/canvas-and-theme-dialog.md): opens the
    // CanvasThemeDialog on its home, the Looks and the Fine-tune rows. Only while the tab has no pages:
    // then each page's title bar holds Style.
    onOpenCanvasTheme:
      isReadOnly || embedMode || styleOnPages
        ? undefined
        : () => {
            setCanvasThemeTab('looks');
            track('UI', 'Opened', 'ThemePicker');
          },
    commentRows,
    commentsPanelPosition,
    onMoveCommentsPanel: (x: number, y: number) => setCommentsPanelPosition({ x, y }),
    onResetCommentsPanel: () => setCommentsPanelPosition(null),
    onOpenCommentsForElement: (id: string) => {
      goToRowElement(id);
      openComments(id);
    },
    actionRows,
    onOpenActionForElement: (id: string) => {
      goToRowElement(id);
      openActionPopover(id);
    },
    onToggleActionDone: isReadOnly
      ? undefined
      : (id: string, done: boolean) => (done ? completeAction(id) : reopenAction(id)),
  };
}
