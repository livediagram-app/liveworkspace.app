import dynamic from 'next/dynamic';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { useRef } from 'react';
import { atLeastInset } from '@livesites/ui';
import { askNameCard, closeNameCard } from '@liveworkspace/workbench/lib/name-card';
import { collaborateClusterTool } from '@liveworkspace/workbench/components/canvas/CollaborateClusterButton';
import { MarqueeRect } from '@liveworkspace/workbench/components/canvas/MarqueeRect';
import { ThemeStrip } from '@liveworkspace/workbench/components/canvas/ThemeStrip';
import { UndoRedoClusterStrip } from '@liveworkspace/workbench/components/canvas/UndoRedoClusterStrip';
import { useCanvasSurface } from '@liveworkspace/workbench/components/canvas/CanvasSurfaceContext';
import { usePublishClusterTools } from '@liveworkspace/workbench/components/chrome/cluster-tools';
import {
  PHONE_CLUSTER_BUTTON_WIDTH,
  PHONE_TOOLBAR_ITEMS,
} from '@liveworkspace/workbench/components/chrome/phone-toolbar-items';
import { PinnedToolsStrip } from '@liveworkspace/workbench/components/chrome/PinnedToolsStrip';
import { kindCounts } from '@liveworkspace/workbench/components/panels/collaborate/collaborate-model';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import { useRenameCurrentRequest } from '@liveworkspace/workbench/hooks/editor/useRenameCurrentRequest';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { contentsClusterLeft } from '@liveworkspace/workbench/lib/contents-sidebar';
import { toSurfacePx, uiScaleStyle } from '@liveworkspace/workbench/lib/ui-scale';
import { ScreenStepper } from '@/components/site/device/ScreenStepper';
import { ViewZoomControls } from '@/components/canvas/view-readers';
import { ToolbarExplorerButton } from '@/components/chrome/ToolbarExplorerButton';
import { TopCenterChrome } from '@/components/chrome/TopCenterChrome';
import { WorkbenchBackButton } from '@/components/chrome/WorkbenchChrome';
import { useSiteRightPanel } from '@/components/site/chrome/right-panel';
import { usePagesRail } from '@/components/site/pages/pages-rail';
import {
  SITE_PAGES_RAIL_WIDTH,
  SitePagesFolded,
  SitePagesSidebar,
  useSitePagesWidth,
} from '@/components/site/pages/SitePagesSidebar';
import { SiteDashboardSurface } from '@/components/site/dashboard/SiteDashboardSurface';
import { useSiteViewSwitch } from '@/components/site/dashboard/useSiteViewSwitch';
import { setSiteEditor, useSiteEditor } from '@/components/site/site-editor-store';
import { SiteToolbar } from '@/components/site/SiteToolbar';
import { useSite } from '@/components/site/useSite';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { toolbarTopClearancePx } from '@/lib/canvas-chrome';
import { selectionBoxColors } from '@/lib/selection-box';
import { getTheme } from '@/lib/themes';
import { panelEnabled } from '@/lib/user-preferences';
import type { CanvasChromeProps } from './CanvasChrome.types';
import { useCanvasChromePanels } from './useCanvasChromePanels';

// The visitor name prompt, gated on `showIdentityPrompt`: false on the common path (the owner opening their own
// site), so its code never blocks the route.
const IdentityPrompt = dynamic(
  () =>
    import('@liveworkspace/workbench/components/palette/IdentityPrompt').then(
      (m) => m.IdentityPrompt,
    ),
  { ssr: false },
);
// The site's Dashboard (docs/specs/040-publishing/site-dashboard.md), loaded the first time it is opened.
const SiteDashboard = dynamic(
  () => import('@/components/site/dashboard/SiteDashboard').then((m) => m.SiteDashboard),
  { ssr: false },
);
// The name tray a guest visitor sees instead of the card (liveworkspace/docs/specs/011-workbench/first-edit.md), loaded
// only when it shows.
const NameTray = dynamic(
  () => import('@liveworkspace/workbench/components/chrome/NameTray').then((m) => m.NameTray),
  { ssr: false },
);

// The chrome over the canvas (docs/specs/004-interface-design/site-editor.md "The chrome"): the menu button and the
// Explorer, the site's toolbar and Pages sidebar, the name card, and the corner's undo, tools, Style and zoom.
export function CanvasChrome(props: CanvasChromeProps) {
  const {
    activeDockPanel,
    canRedo,
    canUndo,
    siteName,
    handleDockButtonClick,
    commentRows,
    actionRows,
    marquee,
    onConfirmIdentity,
    onFitToScreen,
    onRedo,
    onCancelIdentity,
    onUndo,
    readOnly,
    selfParticipant,
    settings,
    showIdentityPrompt,
    showIdentityTray = false,
    tabThemeId,
    identityLockedName,
    zenMode,
    onToggleZen,
  } = props;
  const isMobile = useIsMobileViewport();
  const { appearance } = useAppearance();
  const marqueeColors = selectionBoxColors(
    getTheme(tabThemeId, appearance).elementStroke,
    useCanvasSurface(),
  );
  // Zen / focus mode (docs/specs/007-editor/zen-mode.md): hide all floating chrome.
  // A visitor's name card hides none of it: it is a modal over the canvas (Work Tracker 1522).
  const chromeHidden = zenMode === true;
  // Panels turned off in Settings (docs/specs/007-editor/user-preferences.md) take their cluster
  // buttons with them (Undo / Redo stay). Read once here and handed to
  // useCanvasChromePanels, so a button and its panel share one value.
  const panelsOn = {
    collaborate: panelEnabled(settings, 'collaboratePanelEnabled'),
  };

  // The strip at the top: an Editor's, or a Participant's (docs/specs/013-workspace/share-roles.md).
  const paletteShown = !readOnly || !!props.participantPalette;
  const siteApi = useSite();
  const siteTab = siteApi.site !== null;
  // A site's comment thread or section menu open: the name tray yields its place under the toolbar, so the popover
  // and the section's pin are never under it (section-comments.md "On the canvas").
  const siteOverlayOpen = useSiteEditor((s) => s.thread !== null || s.menu !== null);
  const siteStyleOpen = useSiteEditor((s) => s.panel === 'style');
  // The site's right panel runs to the canvas's foot: the cluster stands left of it (site-editor.md "The chrome").
  const siteRight = useSiteRightPanel(siteApi.canEdit);
  const clusterRight = siteTab && siteRight.content !== null ? siteRight.width + 16 : 16;
  // The Explorer menu button: top-left on desktop; on a phone, its own card at
  // the left of the strip's row, the strip beside it (no room for a corner card
  // above a strip that needs the whole top row). A read-only visitor has no
  // strip, so it keeps the corner there.
  const menuInStrip = isMobile && paletteShown;
  // Rename <Kind> from the search opens the Explorer panel from its menu button, on the open item's name
  // field (liveworkspace/docs/specs/004-index/one-explorer.md "Rename from the search").
  const explorerButtonRef = useRef<HTMLButtonElement>(null);
  const renameCurrent = useRenameCurrentRequest({
    nonce: props.renameCurrentNonce ?? 0,
    explorerOpen: activeDockPanel === 'explorer',
    available: !zenMode && !props.explorerHidden && !props.workbenchBack,
    openExplorer: () => {
      const button = explorerButtonRef.current;
      if (button) handleDockButtonClick('explorer', button);
    },
  });
  // Panel elements + their wiring live in useCanvasChromePanels.
  const { explorerEl, collaborateEl } = useCanvasChromePanels({
    props,
    renameCurrent,
    chromeHidden,
    panelsOn,
  });

  // UI scale (docs/specs/007-editor/ui-scale.md): the strip, the panels and the
  // bottom-right cluster are drawn at it, so the clearances around them follow.
  const panelScale = useUiScale('panels');
  // A site's Pages sidebar (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): always there on a desktop,
  // in Contents' place, the menu box heading it; folded, the rail under the menu box.
  const sitePagesRail = usePagesRail();
  const { dashboard } = useSiteViewSwitch();
  const sitePagesWidth = useSitePagesWidth().width;
  const sitePagesShown = siteTab && !isMobile && !chromeHidden && !zenMode;
  const sitePagesDocked = sitePagesShown && !sitePagesRail;
  // Heading the Pages sidebar while it is docked beneath it; never from the strip's row, where a phone (which has no
  // sidebar) puts it.
  const menuJoin =
    sitePagesDocked && !menuInStrip ? { joinedWidth: sitePagesWidth * panelScale } : {};
  // A workspace frame puts its Back in the menu button's place (WB59), held sideways too: it is the frame's way out.
  const { workbenchBack } = props;
  const explorerMenuButton = workbenchBack ? (
    <WorkbenchBackButton
      onBack={workbenchBack.back}
      backTitle={workbenchBack.backTitle}
      inline={menuInStrip}
      {...menuJoin}
    />
  ) : props.explorerHidden ? null : (
    <ToolbarExplorerButton
      open={activeDockPanel === 'explorer'}
      onToggle={(button) => handleDockButtonClick('explorer', button)}
      buttonRef={explorerButtonRef}
      inline={menuInStrip}
      siteName={siteTab}
      {...menuJoin}
    />
  );

  const cornerScale = useUiScale('cornerButtons');
  // Beside the Pages sidebar, never under it: short of it, where the cluster wraps
  // upward instead (contentsClusterLeft).
  const clusterLeft = sitePagesShown
    ? sitePagesRail
      ? (12 + SITE_PAGES_RAIL_WIDTH) * panelScale + 16
      : contentsClusterLeft(true, panelScale, sitePagesWidth)
    : null;
  // Collaborate as a tool (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The corner's buttons are tools"),
  // offered while the site has a thread or an action, to a view-role visitor too
  // (docs/specs/012-collaboration/assigned-actions.md §5). Zen hides it with the rest of the bar.
  usePublishClusterTools('corner-tools', [
    panelsOn.collaborate &&
      (commentRows.length > 0 || actionRows.length > 0) &&
      collaborateClusterTool({
        openCount: kindCounts('open', commentRows, actionRows).all,
        open: activeDockPanel === 'collaborate',
        onToggle: (button) => handleDockButtonClick('collaborate', button, true),
      }),
  ]);

  return (
    <>
      {/* The menu button's card at the top left (or a workspace frame's Back), first of the canvas's controls in the
          keyboard order (docs/specs/007-editor/toolbar-layout.md); on a phone it rides in the strip's row instead.
          Zen hides it with the rest of the chrome. */}
      {zenMode || menuInStrip ? null : explorerMenuButton}

      {showIdentityPrompt ? (
        <IdentityPrompt
          noun="site"
          help={<HelpArticleLink article="guestIdentity" variant="header" />}
          participant={selfParticipant}
          itemName={siteName}
          lockedName={identityLockedName}
          canComment={paletteShown}
          onJoin={(name) => {
            closeNameCard();
            onConfirmIdentity(name);
          }}
          onCancel={() => {
            closeNameCard();
            onCancelIdentity();
          }}
        />
      ) : null}
      {/* A signed-in visitor's name is their account's: nothing to choose, so no tray. */}
      {showIdentityTray && !identityLockedName && !(siteTab && siteOverlayOpen) ? (
        <NameTray name={selfParticipant.name} onChange={askNameCard} onKeep={onCancelIdentity} />
      ) : null}

      {dashboard && !zenMode ? (
        <SiteDashboardSurface
          left={
            sitePagesShown
              ? sitePagesRail
                ? (12 + SITE_PAGES_RAIL_WIDTH) * panelScale
                : sitePagesWidth * panelScale
              : 0
          }
          top={sitePagesShown && sitePagesRail ? toolbarTopClearancePx(panelScale) : 0}
          leading={menuInStrip ? explorerMenuButton : undefined}
        >
          <SiteDashboard />
        </SiteDashboardSurface>
      ) : null}

      <MarqueeRect store={marquee} stroke={marqueeColors.stroke} fill={marqueeColors.fill} />

      {/* The Offline and follow-me banners, at the top of the canvas. */}
      <TopCenterChrome {...props} />

      {/* The menu button (docs/specs/007-editor/toolbar-layout.md) opens the Explorer as a popover
          (zen hides it, the welcome flow doesn't). */}
      {!zenMode ? explorerEl : null}
      {/* The Collaborate popover (docs/specs/012-collaboration/assigned-actions.md §5): it positions
          against the canvas, so it renders outside the corner layer. */}
      {zenMode ? null : collaborateEl}
      {sitePagesShown ? sitePagesRail ? <SitePagesFolded /> : <SitePagesSidebar /> : null}
      {/* The site's toolbar (docs/specs/004-interface-design/site-editor.md "Chrome"). With no site yet an Editor sees
          Start a Site, and anyone else the empty-canvas card. */}
      {siteTab && !dashboard ? (
        <SiteToolbar hidden={chromeHidden} leading={menuInStrip ? explorerMenuButton : undefined} />
      ) : null}

      {/* The held device's screens (docs/specs/004-interface-design/device-preview.md "Screen 3 of 7"), bottom left. */}
      {siteTab && !dashboard && !chromeHidden ? <ScreenStepper left={clusterLeft ?? 16} /> : null}

      {/* Bottom-right cluster, left to right: Undo / Redo, the pinned bar, Style, then the zoom controls. The buttons
          open their panels as popovers above them (docs/specs/007-editor/live-app.md). */}
      {dashboard ? null : (
        <div
          data-zoom-cluster=""
          data-region="controls"
          // Drawn at the UI scale, still 16px from the corner, or clear of a landscape notch.
          style={
            cornerScale === 1
              ? {
                  right: atLeastInset(`${clusterRight}px`, 'right'),
                  ...(clusterLeft === null ? {} : { left: clusterLeft }),
                }
              : {
                  ...uiScaleStyle(cornerScale),
                  right: atLeastInset(`${toSurfacePx(clusterRight, cornerScale)}px`, 'right'),
                  ...(clusterLeft === null ? {} : { left: toSurfacePx(clusterLeft, cornerScale) }),
                  bottom: toSurfacePx(16, cornerScale),
                }
          }
          // On a phone the cluster stays one row: its buttons share the width there is, PHONE_CLUSTER_BUTTON_WIDTH,
          // from 36px up to their usual 44px (always 44px tall to tap), so Undo, Style and Fit fill the
          // row on a 360px screen and up. It may still wrap, from the right, on a narrower one, so Undo is never
          // pushed off the screen.
          // On a phone Start a Site's sheet (no site yet, an Editor's) runs to the bottom edge: the cluster goes while it
          // shows, rather than sitting over its cards.
          className={`pointer-events-none absolute bottom-4 right-4 z-[var(--z-panel)] flex items-center gap-2 phone:left-4 phone:flex-wrap phone:justify-end phone:gap-1.5 ${clusterLeft === null ? '' : 'flex-wrap-reverse justify-end'} ${!siteTab && siteApi.canEdit ? 'phone:hidden' : ''} ${PHONE_CLUSTER_BUTTON_WIDTH} ${PHONE_TOOLBAR_ITEMS}`}
        >
          {/* Undo / Redo: see UndoRedoClusterStrip. A Participant undoes its own changes too
                (docs/specs/013-workspace/share-roles.md). */}
          {!zenMode && (!readOnly || !!props.participantPalette) ? (
            <UndoRedoClusterStrip
              onUndo={onUndo}
              onRedo={onRedo}
              canUndo={canUndo}
              canRedo={canRedo}
            />
          ) : null}
          {/* The pinned bar (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The pinned bar"): the tools pinned in Tools,
                right of Undo / Redo. */}
          {zenMode ? null : <PinnedToolsStrip />}
          {/* Style (site-editor.md "Style"), an Editor's alone: it opens the Style popover from here (a sheet on a
            phone), as livedocuments' Style does. */}
          {!zenMode && siteTab && siteApi.canEdit ? (
            <ThemeStrip
              title="Style"
              description="One-click presets and fine tuning for the whole site's look."
              open={siteStyleOpen}
              onOpenTheme={() =>
                setSiteEditor({
                  panel: siteStyleOpen ? null : 'style',
                  styleView: null,
                  insertAt: null,
                })
              }
            />
          ) : null}
          <ViewZoomControls
            onZoomIn={props.handleZoomIn}
            onZoomOut={props.handleZoomOut}
            onSetZoom={props.handleSetZoom}
            onFitToScreen={onFitToScreen}
            onToggleZen={onToggleZen}
            zenActive={zenMode}
            zenEnterHere={readOnly}
            pinchOnly={isMobile}
          />
        </div>
      )}
    </>
  );
}
