'use client';

import dynamic from 'next/dynamic';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useStableCallbacks } from '@liveworkspace/workbench/hooks/ui/useStableCallbacks';
import { ItemToolsHost } from '@/components/panels/ItemToolsHost';
import { LazyExplorer } from '@/components/panels/LazyExplorer';
import type { RenameCurrentRequest } from '@liveworkspace/workbench/hooks/editor/useRenameCurrentRequest';
import type { CanvasChromeProps } from './CanvasChrome.types';
import { useExplorerPanelWithheld } from '@liveworkspace/workbench/components/canvas/useWithheldExplorerCloses';

// Loaded once the site has a comment or an action: most never do, so the editor's first load carries none of it.
const CollaboratePanel = dynamic(
  () => import('@/components/panels/CollaboratePanel').then((m) => m.CollaboratePanel),
  { ssr: false },
);

// It only ever opens as a popover, so it has no place of its own to move from.
const noop = () => {};

// The Explorer and the Collaborate panel as elements, each with its own visibility gate: popovers CanvasChrome hangs
// from the menu button and from Tools' Collaborate.
export function useCanvasChromePanels({
  props,
  renameCurrent,
  chromeHidden,
  panelsOn,
}: {
  props: CanvasChromeProps;
  // The Rename command's request for the Explorer's Current card (useRenameCurrentRequest).
  renameCurrent: RenameCurrentRequest;
  chromeHidden: boolean;
  // Which panels are on in Settings (docs/specs/007-editor/user-preferences.md), read by CanvasChrome
  // so each panel and its cluster button agree.
  panelsOn: { collaborate: boolean };
}): {
  // The Explorer, a popover under the menu button (docs/specs/007-editor/toolbar-layout.md).
  explorerEl: ReactNode;
  collaborateEl: ReactNode;
} {
  const {
    activeDockAnchor,
    activeDockPanel,
    actionRows,
    commentRows,
    currentSiteId,
    currentShareCode,
    onRenameCurrentSite,
    onNewSite,
    explorerMenuActions,
    onOpenActionForElement,
    onToggleActionDone,
    activeTabId,
    onOpenCommentsForElement,
    setActiveDockAnchor,
    setActiveDockPanel,
    zenMode,
  } = props;
  // The Inbox's Mark Done for an action on this tab (lib/explorer-inbox-host): the canvas's own verb, through a
  // stable wrapper so the panel's props stay the same while the editor re-renders.
  const { markDone } = useStableCallbacks({
    markDone: (elementId: string, actionId: string) =>
      onToggleActionDone?.(elementId, true, actionId),
  });
  const canMarkDone = Boolean(onToggleActionDone);
  const inboxOpenAction = useMemo(
    () => (canMarkDone && activeTabId ? { tabId: activeTabId, markDone } : null),
    [canMarkDone, activeTabId, markDone],
  );
  // Stable handler identities for the React.memo'd Explorer so it skips re-rendering on every drag frame even
  // though this chrome host re-renders with the canvas. useStableCallbacks
  // keeps each reference fixed while always invoking the latest prop, so
  // there's no stale-closure risk despite the parent's per-frame churn.
  const explorerHandlers = useStableCallbacks({
    onNewSite,
    onMenuShare: explorerMenuActions?.onShare,
    onMenuExport: explorerMenuActions?.onExport,
    onMenuSearch: explorerMenuActions?.onSearch,
    onMenuSettings: explorerMenuActions?.onOpenSettings,
  });
  // The ⋯ menu's rows, stable like the rest; a row stays absent while its
  // handler is, since the stable wrapper alone would always look present.
  const hasShare = !!explorerMenuActions?.onShare;
  const hasExport = !!explorerMenuActions?.onExport;
  const hasSearch = !!explorerMenuActions?.onSearch;
  const hasSettings = !!explorerMenuActions?.onOpenSettings;
  const explorerMenu = useMemo(
    () => ({
      onShare: hasShare ? explorerHandlers.onMenuShare : undefined,
      onExport: hasExport ? explorerHandlers.onMenuExport : undefined,
      onSearch: hasSearch ? explorerHandlers.onMenuSearch : undefined,
      onOpenSettings: hasSettings ? explorerHandlers.onMenuSettings : undefined,
    }),
    [explorerHandlers, hasShare, hasExport, hasSearch, hasSettings],
  );

  const closeDockPanel = useCallback(() => {
    setActiveDockPanel(null);
    setActiveDockAnchor(null);
  }, [setActiveDockPanel, setActiveDockAnchor]);
  // Mounted from its first opening on, never before (its code loads then), and kept mounted after so
  // the folders someone expanded stay expanded.
  const explorerOpen = activeDockPanel === 'explorer';
  const [explorerOpened, setExplorerOpened] = useState(explorerOpen);
  if (explorerOpen && !explorerOpened) setExplorerOpened(true);
  // Withheld (the workbench frame, a phone held sideways, or any phone: phone-apps-drawer.md), an open Explorer closes.
  const explorerHidden = useExplorerPanelWithheld(
    !!props.explorerHidden,
    explorerOpen,
    closeDockPanel,
  );
  // History in the footer's Tools, there from the start (ItemToolsHost), the Explorer or not.
  const explorerEl = (
    <>
      <ItemToolsHost currentSiteId={currentSiteId} currentShareCode={currentShareCode ?? null} />
      {zenMode || explorerHidden || !explorerOpened ? null : (
        <LazyExplorer
          currentSiteId={currentSiteId}
          currentTitle={props.siteName}
          inboxOpenAction={inboxOpenAction}
          currentShareCode={currentShareCode ?? null}
          onRenameCurrent={onRenameCurrentSite}
          renameCurrentRequest={renameCurrent.request}
          onRenameCurrentHandled={renameCurrent.onHandled}
          onNewSite={explorerHandlers.onNewSite}
          menuActions={explorerMenu}
          popoverOpen={explorerOpen}
          popoverAnchor={activeDockAnchor ?? undefined}
          onPopoverClose={closeDockPanel}
        />
      )}
    </>
  );

  // Collaborate panel (docs/specs/012-collaboration/assigned-actions.md §5): a popover hanging above its
  // cluster button (the button opens it through
  // the dock's one-open-at-a-time slot; popoverOpen gates the render).
  // Mounted only while the tab has a thread or an action, the button's gate,
  // and never while its Settings switch is off (docs/specs/007-editor/user-preferences.md).
  const collaborateEl =
    !chromeHidden && panelsOn.collaborate && (commentRows.length > 0 || actionRows.length > 0) ? (
      <CollaboratePanel
        position={null}
        commentRows={commentRows}
        actionRows={actionRows}
        onMoveTo={noop}
        onReset={noop}
        // It steps aside once a row takes you somewhere, or on a phone it
        // would cover the card you just went to.
        onCommentRowClick={(id) => {
          onOpenCommentsForElement(id);
          closeDockPanel();
        }}
        onActionRowClick={(id) => {
          onOpenActionForElement(id);
          closeDockPanel();
        }}
        onToggleActionDone={onToggleActionDone}
        popoverOpen={activeDockPanel === 'collaborate'}
        popoverAnchor={activeDockAnchor ?? undefined}
        asPopover
        dismissOnOutside
        onPopoverClose={closeDockPanel}
      />
    ) : null;

  return { explorerEl, collaborateEl };
}
