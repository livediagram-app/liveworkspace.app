// The canvas props the chrome reads (docs/specs/007-editor/blueprints/typing.md "Performance and limits"). The
// Canvas hands the chrome these and nothing else, behind a memo boundary, so a canvas prop the chrome never reads (the
// chart palette, the arrow preview) changing on a typing commit never renders it. CanvasChromeProps is typed from this
// list, so the chrome reading a prop that is not here fails the typecheck rather than going stale.

import { useStableObject } from '@liveworkspace/workbench/hooks/ui/useStableObject';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import { PALETTE_ADD_HANDLER_KEYS } from '@/components/palette/palette-add-handlers';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';

export const CANVAS_CHROME_PROP_KEYS = [
  ...PALETTE_ADD_HANDLER_KEYS,
  'actionRows',
  'activeTabId',
  'canRedo',
  'canUndo',
  'canvasTool',
  'commentRows',
  'commentsPanelPosition',
  'currentDocumentId',
  'currentShareCode',
  'documentName',
  'elements',
  'explorerHidden',
  'explorerMenuActions',
  'formatSourceId',
  'identityLockedName',
  'layers',
  'mapPosition',
  'onCancelDraw',
  'onCancelIdentity',
  'onConfirmIdentity',
  'onExitFormatTool',
  'onFitToScreen',
  'onMoveCommentsPanel',
  'onMoveMap',
  'onNewDocument',
  'onOpenActionForElement',
  'onOpenCanvasTheme',
  'onOpenCommentsForElement',
  'onRedo',
  'onRenameCurrentDocument',
  'renameCurrentNonce',
  'onResetCommentsPanel',
  'onResetMap',
  'onSetCanvasTool',
  'onToggleActionDone',
  'onToggleZen',
  'onUndo',
  'pagesMode',
  'pendingDraw',
  'readOnly',
  'selfParticipant',
  'settings',
  'setViewportOffset',
  'setViewportZoom',
  'showIdentityPrompt',
  'showIdentityTray',
  'snapGuideStore',
  'tabBackgroundColor',
  'tabFinish',
  'tabFont',
  'tabLayers',
  'tabThemeId',
  'takePart',
  'userPreferences',
  'workbenchBack',
  'zenMode',
] as const satisfies readonly (keyof CanvasProps)[];

export type CanvasChromeOwnProps = Pick<CanvasProps, (typeof CANVAS_CHROME_PROP_KEYS)[number]>;

/** Just the chrome's props out of the Canvas's. */
function pickCanvasChromeProps(props: CanvasProps): CanvasChromeOwnProps {
  const out: Partial<Record<keyof CanvasChromeOwnProps, unknown>> = {};
  for (const key of CANVAS_CHROME_PROP_KEYS) out[key] = props[key];
  return out as CanvasChromeOwnProps;
}

const NONE = {};

/** The pages' view as the chrome sees it: without the writing, and its identity changing only when a page or the
 *  stage does. The editor rebuilds the view on every render, a typing commit among them. */
function useChromePagesView(
  view: PagesModeView | null | undefined,
): PagesModeView | null | undefined {
  const { articles: _writing, ...rest } = view ?? (NONE as Partial<PagesModeView>);
  const stable = useStableObject(rest) as PagesModeView;
  return view ? stable : view;
}

/** Everything the Canvas hands the chrome: its own props and the pages' view without the writing. Behind the chrome's
 *  memo boundary, a typing commit changes none of it. */
export function useCanvasChromeProps(props: CanvasProps): CanvasChromeOwnProps {
  const pagesMode = useChromePagesView(props.pagesMode);
  return { ...pickCanvasChromeProps(props), pagesMode };
}
