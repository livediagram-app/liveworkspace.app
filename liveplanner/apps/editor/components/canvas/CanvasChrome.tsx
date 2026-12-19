import { ViewZoomControls } from '@/components/canvas/view-readers';
import type { MarqueeState } from '@liveworkspace/workbench/components/canvas/MarqueeRect';
import type { ReadableStore } from '@liveworkspace/workbench/lib/state-store';
import { votesSpentBy } from '@liveplanner/project';
import { participantKey } from '@/lib/identity';
import { useVoteReviewOpener } from '@liveworkspace/workbench/hooks/canvas/useVoteReviewOpener';
import { CanvasGuideOverlay } from '@/components/canvas/CanvasGuideOverlay';
import { TopCenterChrome } from '@/components/chrome/TopCenterChrome';
// Lazy-load the visitor name prompt the same way ExportTabDialog + ShareDialog already are. It is gated on
// `showIdentityPrompt`, false on the common path (the owner opening their own project); for a visitor the empty
// canvas underneath has already rendered, so the prompt fades in a frame later rather than blocking the route on its JS.
import dynamic from 'next/dynamic';
import { askNameCard, closeNameCard } from '@liveworkspace/workbench/lib/name-card';
const IdentityPrompt = dynamic(
  () => import('@/components/palette/IdentityPrompt').then((m) => m.IdentityPrompt),
  { ssr: false },
);
// The name tray a guest visitor sees instead of the card (liveworkspace/docs/specs/011-workbench/first-edit.md), loaded
// only when it shows.
const NameTray = dynamic(
  () => import('@liveworkspace/workbench/components/chrome/NameTray').then((m) => m.NameTray),
  { ssr: false },
);
// Board configure opens on demand (a board's Configure), so its panels, presets and preset art stay off first load.
const BoardConfigureDialog = dynamic(
  () =>
    import('@/components/plan/configure/BoardConfigureDialog').then((m) => m.BoardConfigureDialog),
  { ssr: false },
);

import { OffscreenContentHint } from '@liveworkspace/workbench/components/canvas/OffscreenContentHint';
import { ToolbarExplorerButton } from '@/components/chrome/ToolbarExplorerButton';
import { CatchUpToolsPublisher } from '@/components/catch-up/catch-up-tools-item';
import {
  TrashDropTarget,
  usePlanCardDragging,
  useTrashCount,
  useTrashSegmentShown,
} from '@/components/canvas/TrashClusterButton';
import { planCornerTools } from '@/components/canvas/plan-corner-tools';
import { PlanAiToolsPublisher } from '@/components/plan-ai/plan-ai-tools-item';
import { ForecastToolsPublisher } from '@/components/forecast/forecast-tools-item';
import { usePublishSessionCluster, useSessionFootHeight } from '@/components/session/session-foot';
import { useTabShowsCards } from '@/hooks/sheets/card-table-sheets';
import {
  sessionStripTools,
  stripCanStart,
  usePublishSessionTools,
} from '@/components/canvas/SessionClusterStrip';
import { usePlanVoting } from '@/hooks/plan/usePlanVoting';
import { useCanvasCovered, usePlanTabKind } from '@/hooks/plan/plan-cover-store';

// How far the bottom-right cluster moves in and up over a covering board or Sheet: the cover's padding (12 px) and a
// little more in, and past the element's bottom scrollbar up.
const COVERED_CLUSTER_INSET = { x: 16, y: 20 };
const NO_CLUSTER_INSET = { x: 0, y: 0 };
// Over a Form tab on a desktop (docs/specs/030-forms/forms.md "Building a form"): in past the page's own scrollbar,
// which runs down its right edge, and up off the bottom edge, so Style never sits on the scrollbar. A phone's
// scrollbars float over the page and take no room.
const FORM_CLUSTER_INSET = { x: 20, y: 12 };
import { ThemeStrip } from '@liveworkspace/workbench/components/canvas/ThemeStrip';
import { usePublishClusterTools } from '@liveworkspace/workbench/components/chrome/cluster-tools';
import { FormProblemsButton } from '@/components/forms/FormProblemsButton';
import { UndoRedoClusterStrip } from '@liveworkspace/workbench/components/canvas/UndoRedoClusterStrip';
import { PinnedToolsStrip } from '@liveworkspace/workbench/components/chrome/PinnedToolsStrip';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import {
  Fragment,
  useEffect,
  useRef,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import type { ShapeElement } from '@liveplanner/project';
import type { DockAnchor, DockPanel } from '@/hooks/canvas/useDockPopovers';
import { useCornerDocking } from '@/hooks/ui/useCornerDocking';
import { PanelSnapSlot } from '@liveworkspace/workbench/components/canvas/PanelSnapSlot';
import { useRenameCurrentRequest } from '@liveworkspace/workbench/hooks/editor/useRenameCurrentRequest';
import { useCanvasChromePanels } from './useCanvasChromePanels';
import { PANEL_CORNERS, PANEL_IDS, cornerBottomInset, type PanelCorner } from '@/lib/panel-layout';
import { atLeastInset } from '@liveplanner/ui';
import { PHONE_TOOLBAR_ITEMS } from '@/components/chrome/phone-toolbar-items';
import { PHONE_CLUSTER_BUTTON_WIDTH } from '@/components/chrome/phone-toolbar-items';
import { useSnapHaptic } from '@liveworkspace/workbench/hooks/canvas/useSnapHaptic';
import { collaborateClusterTool } from '@liveworkspace/workbench/components/canvas/CollaborateClusterButton';
import { kindCounts } from '@liveworkspace/workbench/components/panels/collaborate/collaborate-model';
import { panelEnabled } from '@/lib/user-preferences';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import { toSurfacePx, uiScaleStyle } from '@liveworkspace/workbench/lib/ui-scale';
import { useSnapGuides } from '@liveworkspace/workbench/hooks/canvas/useSnapGuideState';
import {
  setConfiguring,
  useConfigurableTarget,
  useConfiguring,
  type ConfigureKind,
} from '@/hooks/plan/configure-store';
import { track } from '@/lib/telemetry';

// Configure's opening, as each surface's cog told it before (docs/specs/026-plan/configure.md "Telemetry").
const CONFIGURE_OPENED: Record<ConfigureKind, readonly [Parameters<typeof track>[0], string]> = {
  board: ['Plan', 'BoardSettings'],
  sheet: ['Sheet', 'Settings'],
  form: ['Plan', 'ConfigureForm'],
  dashboard: ['Plan', 'DashboardSettings'],
};
function trackConfigureOpened(kind: ConfigureKind): void {
  const [category, type] = CONFIGURE_OPENED[kind];
  track(category, 'Opened', type);
}

// Values the Canvas computes (selection projection + layout/dock/zoom
// state) and threads into the chrome alongside its own props.
type ChromeExtras = {
  // The canvas <main>'s measured size.
  mainSize: { width: number; height: number };
  // True when every element has scrolled out of view: show the nudge above
  // the Fit button (useOffscreenContent in Canvas).
  offscreenContent: boolean;
  // The sweep's rect, read only by the marquee rectangle (docs/specs/008-canvas/canvas-performance.md).
  marquee: ReadableStore<MarqueeState | null>;
  wrapperRef: RefObject<HTMLDivElement | null>;
  activeDockPanel: DockPanel | null;
  setActiveDockPanel: Dispatch<SetStateAction<DockPanel | null>>;
  activeDockAnchor: DockAnchor | null;
  setActiveDockAnchor: Dispatch<SetStateAction<DockAnchor | null>>;
  handleDockButtonClick: (id: DockPanel, button: HTMLElement, above?: boolean) => void;
  handleZoomIn: () => void;
  handleZoomOut: () => void;
  handleSetZoom: (zoom: number) => void;
};

export type CanvasChromeProps = CanvasProps & ChromeExtras;

// Per-corner stack container classes (docs/specs/007-editor/panel-docking.md). Each is an absolute,
// pointer-inert flex column pinned to one corner of the dock layer
// (inset 16px = the `*-4` resting inset). Top corners stack downward,
// bottom corners upward (flex-col-reverse) so the first panel always
// sits flush to the corner and the rest flow away from it.

const DOCK_CORNER_CLASS: Record<PanelCorner, string> = {
  'top-left': 'left-4 top-4 flex-col items-start',
  'top-right': 'right-4 top-4 flex-col items-end',
  'bottom-left': 'left-4 bottom-4 flex-col-reverse items-start',
  // bottom-right omits `bottom-4`; its bottom is set inline to clear the
  // fixed zoom controls (cornerBottomInset), so panels docked there sit
  // above the zoom bar instead of overlapping it.
  'bottom-right': 'right-4 flex-col-reverse items-end',
};

// The chrome layer of the canvas: empty-state prompt, template picker,
// multi-select toolbar, mode banners, the menu button and Explorer, the
// corner panels, the palette strip, and the zoom / undo cluster. Extracted from Canvas.tsx verbatim; consumes
// Canvas's props plus the computed ChromeExtras.

export function CanvasChrome(props: CanvasChromeProps) {
  const {
    activeDockPanel,
    canRedo,
    canUndo,
    projectName,
    elements,
    handleDockButtonClick,
    handleSetZoom,
    handleZoomIn,
    handleZoomOut,
    marquee,
    commentRows,
    actionRows,
    onOpenCanvasTheme,
    onConfirmIdentity,
    offscreenContent,
    onFitToScreen,
    onRedo,
    onCancelIdentity,
    onUndo,
    readOnly,
    selfParticipant,
    settings,
    snapGuideStore,
    showIdentityPrompt,
    showIdentityTray = false,
    tabThemeId,
    identityLockedName,
    welcomeOpen,
    wrapperRef,
    zenMode,
    onToggleZen,
  } = props;
  // The view is not a prop here: the parts that show it read it from the viewport store, so a pan or
  // zoom renders them and not this chrome or its panels (docs/specs/008-canvas/blueprints/viewport-store.md).
  // Zen / focus mode (docs/specs/007-editor/zen-mode.md): hide all floating chrome. `chromeHidden`
  // folds it in next to the welcome-flow gate that already suppresses
  // the same panels, so each panel stays hidden in either state.
  const chromeHidden = welcomeOpen || zenMode === true;
  // Panels turned off in Settings (docs/specs/007-editor/user-preferences.md) take their cluster
  // buttons with them (Undo / Redo stay). Read once here and handed to
  // useCanvasChromePanels, so a button and its panel share one value.
  const panelsOn = {
    collaborate: panelEnabled(settings, 'collaboratePanelEnabled'),
  };

  // --- Corner docking (docs/specs/007-editor/panel-docking.md) — see useCornerDocking. ---
  const { isMobile, dock, dockLayerRef, cornerRefs, dockingActive, panelWiringFor } =
    useCornerDocking({ zenMode: zenMode === true });
  // The drag's snap guides, from the editor's store: a new set renders this chrome only.
  const { snapGuides, distGuides, snapTargets } = useSnapGuides(snapGuideStore);
  // A tick as a move catches an alignment guide (Android; @liveworkspace/workbench/lib/haptics).
  useSnapHaptic(snapGuides.length > 0);

  // The Vote button, which a starting results walkthrough opens Tools at Vote from, for whoever drives it.
  const voteButtonRef = useVoteReviewOpener(!!props.voteReview?.canControl);
  // No palette (docs/specs/026-plan/plan-mode.md "No palette"): a board, sheet or dashboard carries its own tools.
  // The Explorer menu button keeps its corner, top-left.
  // Rename <Kind> from the search opens the Explorer panel from its menu button, on the open item's name
  // field (liveworkspace/docs/specs/004-index/one-explorer.md "Rename from the search").
  const explorerButtonRef = useRef<HTMLButtonElement>(null);
  const renameCurrent = useRenameCurrentRequest({
    nonce: props.renameCurrentNonce ?? 0,
    explorerOpen: activeDockPanel === 'explorer',
    available: !zenMode && !props.explorerHidden,
    openExplorer: () => {
      const button = explorerButtonRef.current;
      if (button) handleDockButtonClick('explorer', button);
    },
  });
  const explorerMenuButton = props.explorerHidden ? null : (
    <ToolbarExplorerButton
      open={activeDockPanel === 'explorer'}
      onToggle={(button) => handleDockButtonClick('explorer', button)}
      buttonRef={explorerButtonRef}
    />
  );

  // A board or Sheet covering the canvas (maximised or filling its tab, not a Dashboard's page): the bottom-right
  // cluster moves inside its frame.
  const canvasCovered = useCanvasCovered();
  const tabPlanKind = usePlanTabKind();
  // A Session tab offers neither AI nor Style, and Undo Last in its bar stands for Undo and Redo
  // (docs/specs/026-plan/session-tabs.md "The action bar").
  const onSessionTab = tabPlanKind === 'session';
  // The tab's surface for the cluster's Configure tool (docs/specs/026-plan/configure.md "Where it opens"): a Board
  // tab's board, a Sheet tab's Sheet, a Form or Dashboard tab.
  const configurable = useConfigurableTarget();
  // Configure's screen, over the surface it sets up. A board's is drawn here; a Sheet's, a form's and a dashboard's by
  // the surface itself, which holds what they change.
  const configuring = useConfiguring();
  // Leaving the editor closes it, so it never reopens on the next visit.
  useEffect(() => () => setConfiguring(false), []);
  const configuredElement =
    configuring && configurable?.kind === 'board'
      ? elements.find((e): e is ShapeElement => e.id === configurable.id && e.type === 'shape')
      : undefined;
  // A Dashboard's, a Form tab's or a Session tab's page covers the canvas as a page, not an element.
  const elementCovers =
    canvasCovered &&
    tabPlanKind !== 'dashboard' &&
    tabPlanKind !== 'form' &&
    tabPlanKind !== 'session';
  // Over a Session tab's foot off a phone, the cluster sits just above it, never on the action bar ("The action bar"):
  // the foot ends 12px above the cluster's 16px corner offset (the canvas frame), so its height plus 4 leaves an 8px gap.
  // Its own height goes back to the card, whose Details column then ends above it.
  const sessionFoot = useSessionFootHeight();
  const overSessionFoot = onSessionTab && sessionFoot > 0 && !isMobile;
  const clusterRef = useRef<HTMLDivElement>(null);
  usePublishSessionCluster(clusterRef, overSessionFoot);
  const clusterInset = overSessionFoot
    ? { x: 0, y: sessionFoot + 4 }
    : elementCovers
      ? COVERED_CLUSTER_INSET
      : canvasCovered && tabPlanKind === 'form' && !isMobile
        ? FORM_CLUSTER_INSET
        : NO_CLUSTER_INSET;
  // Plan's Timer and Vote, only for a board made for voting (or a session running), never on a Dashboard.
  const planVoting = usePlanVoting(elements, !!props.tabVote || !!props.sessionTools?.timer);
  const stripTools = sessionStripTools(planVoting);
  // Plan's card strip shows only while the tab has something that shows cards (items.md "The Plan strip").
  const tabShowsCards = useTabShowsCards(elements);
  const trashCount = useTrashCount();
  // A dragged card's drop target, beside the cluster while an Editor drags one (items.md "Trash"): a status mark, fixed.
  const dragging = usePlanCardDragging();
  // A pinned Trash's own button turns into the target in place, so the standalone one shows only without it.
  const trashSegmentShown = useTrashSegmentShown();
  // Timer and Vote, tools in Tools pinned by default to the bar right of Undo / Redo where the tab offers them
  // (session-tools.md "The Session strip"; liveworkspace/docs/specs/004-index/footer-tools-menu.md "Pinning a tool").
  usePublishSessionTools(
    props.sessionTools && stripTools
      ? {
          timer: props.sessionTools.timer,
          voteRunning: !!props.tabVote,
          // A Participant votes too (docs/specs/013-workspace/share-roles.md), so it sees its dots left.
          voteDotsLeft:
            props.tabVote?.active && (!readOnly || props.takePart)
              ? Math.max(
                  0,
                  props.tabVote.votesPerPerson -
                    votesSpentBy(props.tabVote, participantKey(selfParticipant)),
                )
              : null,
          voteReviewing: !!props.voteReview,
          voteButtonRef,
          canStart: stripCanStart(!!readOnly),
          offersTimer: stripTools.timer,
        }
      : null,
  );
  // The corner's other buttons as tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The corner's buttons
  // are tools"; Work Tracker 1845), each offered, and pinned by default, where and when its button showed: the Trash
  // and Card Types, an Editor's alone, while the tab shows cards; Collaborate while the tab has a thread or an action
  // (a view-role visitor too, docs/specs/012-collaboration/assigned-actions.md §5); Board on a Board tab
  // (plan-board.md "Configure"). Zen hides them with the rest of the bar.
  usePublishClusterTools('corner-tools', [
    ...planCornerTools({
      editor: !readOnly,
      tabShowsCards,
      trashCount,
      phone: isMobile,
      configurable: configurable?.kind ?? null,
      openPanel: activeDockPanel,
      configuring,
      onTogglePanel: (panel, button) => handleDockButtonClick(panel, button, true),
      onConfigure: () => {
        if (!configuring && configurable) trackConfigureOpened(configurable.kind);
        setConfiguring(!configuring);
      },
    }),
    panelsOn.collaborate &&
      (commentRows.length > 0 || actionRows.length > 0) &&
      collaborateClusterTool({
        openCount: kindCounts('open', commentRows, actionRows).all,
        open: activeDockPanel === 'collaborate',
        onToggle: (button) => handleDockButtonClick('collaborate', button, true),
      }),
  ]);
  // Panel elements + their wiring live in useCanvasChromePanels.
  const {
    panelEls,
    explorerEl,
    collaborateEl,
    cardTypesPopoverEl,
    trashPopoverEl,
    sessionPopoverEl,
  } = useCanvasChromePanels({
    props,
    renameCurrent,
    stripTools,
    chromeHidden,
    isMobile,
    panelWiringFor,
    panelsOn,
  });

  // UI scale (docs/specs/007-editor/ui-scale.md): the bottom-right cluster is drawn at it, so the clearances around
  // it follow.
  const cornerScale = useUiScale('cornerButtons');
  const clusterX = clusterInset.x;
  // Bucketing keys off the persisted placement ONLY (not which panel is
  // mid-drag): a dragged panel must stay in the same DOM parent for the
  // whole gesture — reparenting it would remount the component and drop
  // the in-flight drag. While lifted it just renders `position: absolute`
  // in place (MovablePanel), and its corner siblings reflow into the gap.
  // The persisted corner/free placement only changes on pointer-up.
  const freePanelIds = PANEL_IDS.filter(
    (id) => panelEls[id] != null && dock.placementOf(id).mode === 'free',
  );
  const snapCorner = dock.drag?.candidate ?? null;
  const snapHeight = dock.drag?.height ?? 0;
  const dockedLayer = dockingActive ? (
    <div ref={dockLayerRef} className="pointer-events-none absolute inset-0 z-[var(--z-panel)]">
      {PANEL_CORNERS.map((corner) => {
        const children = dock.cornerStacks[corner].filter((id) => panelEls[id] != null);
        // Show the live landing slot at the end of the candidate corner's
        // stack (flexbox places it where the panel will actually land).
        const showSlot = snapCorner === corner;
        if (children.length === 0 && !showSlot) return null;
        return (
          <div
            key={corner}
            ref={(el) => {
              cornerRefs.current[corner] = el;
            }}
            style={{
              ...(corner === 'bottom-right'
                ? { bottom: cornerBottomInset(corner, cornerScale) }
                : undefined),
            }}
            className={`pointer-events-none absolute flex gap-4 ${DOCK_CORNER_CLASS[corner]}`}
          >
            {children.map((id) => (
              <Fragment key={id}>{panelEls[id]}</Fragment>
            ))}
            {showSlot ? <PanelSnapSlot height={snapHeight} /> : null}
          </div>
        );
      })}
      {freePanelIds.map((id) => (
        <Fragment key={id}>{panelEls[id]}</Fragment>
      ))}
    </div>
  ) : null;

  return (
    <>
      {/* The empty-canvas hint is now a dismissible bottom banner
        (EmptyCanvasBanner), rendered by EditorView alongside the sign-in /
        theme banners rather than a centre-of-canvas card. */}

      {showIdentityPrompt ? (
        <IdentityPrompt
          participant={selfParticipant}
          projectName={projectName}
          lockedName={identityLockedName}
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
      {showIdentityTray && !identityLockedName ? (
        <NameTray name={selfParticipant.name} onChange={askNameCard} onKeep={onCancelIdentity} />
      ) : null}

      <CanvasGuideOverlay
        alignGuides={snapGuides}
        allSnapTargets={snapTargets}
        distGuides={distGuides}
        marquee={marquee}
        tabThemeId={tabThemeId}
        wrapperRef={wrapperRef}
        mainSize={props.mainSize}
      />

      {/* Top-of-canvas floating chrome (docs/specs/008-canvas/canvas-and-palette.md): owner / role badge, the
        active editor-mode banner, multi-selection toolbar, session timer
        and vote banner — laid out as one non-overlapping stack. */}
      <TopCenterChrome {...props} />

      {/* The menu button (docs/specs/007-editor/toolbar-layout.md) opens the Explorer as a popover
        (zen hides it, the welcome flow doesn't). */}
      {!zenMode ? (
        <>
          {explorerMenuButton}
          {explorerEl}
        </>
      ) : null}
      {/* The Collaborate popover (docs/specs/012-collaboration/assigned-actions.md §5): it positions
        against the canvas, so it renders outside the corner layer. */}
      {zenMode ? null : collaborateEl}
      {zenMode ? null : cardTypesPopoverEl}
      {zenMode ? null : trashPopoverEl}
      {/* The Session strip's popover, in Zen too, as its strip is (docs/specs/012-collaboration/session-tools.md). */}
      {sessionPopoverEl}

      {/* Corner panels (docs/specs/007-editor/panel-docking.md). Distributed into per-corner stack
        containers (with a free layer + snap guides) by `dockedLayer`; in zen they render inline.
        Each element carries its own visibility gate, so the welcome-flow / read-only / zen
        suppression is unchanged. */}
      {dockingActive ? dockedLayer : <>{panelEls.collaborate}</>}

      {/* Bottom-right cluster. Order, left to right: the Undo / Redo
        strip, the Session strip (Timer, Vote), the mode's own strip (Contents, Plan), the
        Collaborate button (only while the tab has a thread or an action), the Layers and
        Theme & Canvas strip, then the Zoom controls. The buttons open their panels as popovers
        above them (docs/specs/007-editor/editor-app.md). */}
      <div
        ref={clusterRef}
        // Zen keeps the zoom controls as its one way back out.
        data-zoom-cluster=""
        data-region="controls"
        // Drawn at the UI scale, still 16px from the corner, or clear of a landscape notch.
        // Over a maximised or tab-filling board or Sheet it sits inside the element's frame, clear of its edge and its
        // scrollbar: in by the cover's padding and up past the scrollbar (docs/specs/026-plan/plan-board.md "Maximised
        // board").
        style={
          cornerScale === 1
            ? {
                right: atLeastInset(`${16 + clusterX}px`, 'right'),
                ...(clusterInset.y ? { bottom: 16 + clusterInset.y } : {}),
              }
            : {
                ...uiScaleStyle(cornerScale),
                right: atLeastInset(`${toSurfacePx(16 + clusterX, cornerScale)}px`, 'right'),
                bottom: toSurfacePx(16 + clusterInset.y, cornerScale),
              }
        }
        // On a phone the cluster stays one row (docs/specs/012-collaboration/session-tools.md "The Session
        // strip"): its buttons share the width there is, PHONE_CLUSTER_BUTTON_WIDTH, from 36px up to their
        // usual 44px (always 44px tall to tap), so Undo, the Session strip, Layers and Theme and Fit fill the
        // row on a 360px screen and up. It may still wrap, from the right, on a narrower one, so Undo is never
        // pushed off the screen.
        className={`pointer-events-none absolute bottom-4 right-4 z-[var(--z-panel)] flex items-center gap-2 phone:left-4 phone:flex-wrap phone:justify-end phone:gap-1.5 ${PHONE_CLUSTER_BUTTON_WIDTH} ${PHONE_TOOLBAR_ITEMS}`}
      >
        {welcomeOpen ? null : (
          <>
            {offscreenContent ? <OffscreenContentHint onBringBack={onFitToScreen} /> : null}
            {/* Catch Up, leading Tools' Collaborate (docs/specs/026-plan/catch-up.md "The badge"). */}
            <CatchUpToolsPublisher />
            {/* Undo / Redo: see UndoRedoClusterStrip. A Participant undoes its own changes too
              (docs/specs/013-workspace/share-roles.md). */}
            {!zenMode && !onSessionTab && (!readOnly || !!props.participantPalette) ? (
              <UndoRedoClusterStrip
                onUndo={onUndo}
                onRedo={onRedo}
                canUndo={canUndo}
                canRedo={canRedo}
              />
            ) : null}
            {/* The pinned bar (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The pinned bar"): right of
              Undo / Redo, a voting board's Timer and Vote pinned there by default, kept in Zen as the Session strip
              was. Edit with AI is in Tools (docs/specs/026-plan/plan-ai.md "In Tools"), pinnable like any tool. */}
            <PlanAiToolsPublisher />
            {/* Forecast, in Tools' Organise (docs/specs/026-plan/forecast.md "Where it lives"). */}
            <ForecastToolsPublisher />
            <PinnedToolsStrip
              zen={!!zenMode}
              dataTourId="session-tools"
              // A phone's one row holds two pins beyond the default ones; the rest fold into +N.
              phoneSlots={2}
            />
            {/* The Trash's drop target while an Editor drags a card (docs/specs/026-plan/items.md "Trash"), off a
              phone: the pinned Trash's own button turns into it in place (TrashSegment); with the Trash unpinned
              (or empty, so not offered) it stands on its own beside the bar. */}
            {!zenMode &&
            tabShowsCards &&
            !readOnly &&
            dragging &&
            !isMobile &&
            !trashSegmentShown ? (
              <TrashDropTarget />
            ) : null}
            {/* An open Form tab's Problems, left of Style, while it has any (FormProblemsButton): a status mark, fixed. */}
            {!zenMode ? <FormProblemsButton /> : null}
            {/* Style, the Theme & Canvas brush (docs/specs/011-theme/canvas-and-theme-dialog.md, its one entry point;
              read-only sessions pass no handler; none on a Session tab), fixed. */}
            {!zenMode ? (
              <ThemeStrip onOpenTheme={onSessionTab ? undefined : onOpenCanvasTheme} />
            ) : null}
            <ViewZoomControls
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onSetZoom={handleSetZoom}
              onFitToScreen={onFitToScreen}
              onToggleZen={onToggleZen}
              zenActive={zenMode}
              // View-only visitors have no palette (so no canvas-tool
              // dropdown); the zoom controls keep the enter button for them.
              zenEnterHere={readOnly}
              pinchOnly={isMobile}
            />
          </>
        )}
      </div>
      {configuredElement ? (
        <BoardConfigureDialog element={configuredElement} onClose={() => setConfiguring(false)} />
      ) : null}
    </>
  );
}
